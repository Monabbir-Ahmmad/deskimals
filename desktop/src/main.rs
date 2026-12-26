// Deskimals on top of the desktop, without Wallpaper Engine: a see-through window that clicks pass straight through,
// and a small menu in the tray. The only thing it reads is where the mouse pointer is.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex, thread, time::{Duration, Instant}};
use tauri::{
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
    tray::TrayIconBuilder,
    AppHandle, Manager, Monitor, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Wry,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const SIZES: [(&str, f64); 4] = [("Small", 0.4), ("Medium", 0.6), ("Large", 0.9), ("Huge", 1.4)];
const SPEEDS: [(&str, f64); 3] = [("Slow", 0.6), ("Normal", 1.0), ("Fast", 1.5)];

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct Settings { animal: String, size: f64, speed: f64, #[serde(skip_deserializing)] hidden: bool, told: bool }
impl Default for Settings {
    fn default() -> Self { Self { animal: "cat".into(), size: 0.6, speed: 1.0, hidden: false, told: false } }
}

#[derive(Clone, Deserialize)]
struct Animal { id: String, name: String }
#[derive(Clone, Deserialize)]
struct Group { name: String, animals: Vec<Animal> }
#[derive(Clone, Default, Deserialize)]
struct Report { x: f64, w: f64, h: f64, drawn: f64, total: f64, is3d: bool, why: String }

/// Part of the desktop, in the units the pointer is measured in.
#[derive(Clone, Copy, PartialEq, Default)]
struct Area { x: f64, y: f64, w: f64, h: f64 }
impl Area {
    fn has(&self, p: (f64, f64)) -> bool { p.0 >= self.x && p.1 >= self.y && p.0 < self.x + self.w && p.1 < self.y + self.h }
}
#[derive(Clone, Copy, PartialEq, Default)]
struct Screen { all: Area, free: Area, scale: f64 } // free = without the taskbar, scale = units in one pixel of the page

#[derive(Default)]
struct State {
    set: Settings, groups: Vec<Group>, at: Screen, last: Option<(f64, f64)>, still: u32, away: Option<Instant>, looked: Option<Instant>,
    checking: bool, pretend: Option<(f64, f64)>, report: Option<Report>,
}
type Shared = Mutex<State>;

fn wayland() -> bool { cfg!(target_os = "linux") && std::env::var_os("WAYLAND_DISPLAY").is_some() }
fn window(app: &AppHandle) -> Option<WebviewWindow> { app.get_webview_window("pet") }
fn tell(app: &AppHandle, js: String) { if let Some(w) = window(app) { let _ = w.eval(js); } }

/* ---------- screens ----------
   Windows and Linux measure everything in real pixels. macOS measures in points, which Tauri multiplies
   by the scale of the main screen for the pointer, but by each screen's own scale for the screens. */
fn pointer(app: &AppHandle) -> Option<(f64, f64)> {
    let p = app.cursor_position().ok()?;
    let k = if cfg!(target_os = "macos") { app.primary_monitor().ok()??.scale_factor() } else { 1.0 };
    Some((p.x / k, p.y / k))
}
fn screen(m: &Monitor) -> Screen {
    let (own, k) = (m.scale_factor(), if cfg!(target_os = "macos") { m.scale_factor() } else { 1.0 });
    let area = |x: i32, y: i32, w: u32, h: u32| Area { x: x as f64 / k, y: y as f64 / k, w: w as f64 / k, h: h as f64 / k };
    let (p, s, f) = (m.position(), m.size(), m.work_area());
    Screen { all: area(p.x, p.y, s.width, s.height), free: area(f.position.x, f.position.y, f.size.width, f.size.height), scale: own / k }
}
fn screens(app: &AppHandle) -> Vec<Screen> { app.available_monitors().unwrap_or_default().iter().map(screen).collect() }
fn place(app: &AppHandle, s: &Screen) {
    let (Some(w), a) = (window(app), s.free) else { return };
    if cfg!(target_os = "macos") {
        let _ = w.set_position(tauri::LogicalPosition::new(a.x, a.y));
        let _ = w.set_size(tauri::LogicalSize::new(a.w, a.h));
    } else {
        let _ = w.set_position(tauri::PhysicalPosition::new(a.x, a.y));
        let _ = w.set_size(tauri::PhysicalSize::new(a.w, a.h));
    }
}

/// Runs about 60 times a second while the pointer moves. Returns how long to wait until the next look.
fn look(app: &AppHandle) -> u64 {
    let shared = app.state::<Shared>();
    let mut s = shared.lock().unwrap();
    if s.set.hidden { return 500; }
    let Some(p) = s.pretend.or_else(|| pointer(app)) else { return 500 };

    // Another screen, or this one changed: move there, and come in from the side the pet was on.
    let mut goal = None;
    if s.at.all.has(p) {
        s.away = None;
        if s.looked.map_or(true, |t| t.elapsed() > Duration::from_secs(2)) {
            s.looked = Some(Instant::now());
            goal = screens(app).into_iter().find(|q| q.all.has(p)).filter(|q| *q != s.at);
        }
    } else if s.away.get_or_insert_with(Instant::now).elapsed() > Duration::from_millis(200) {
        s.away = None;
        goal = screens(app).into_iter().find(|q| q.all.has(p));
    }
    if let Some(to) = goal {
        let (o, n) = (s.at.free, to.free);
        let part = |v: f64, from: f64, size: f64| ((v - from) / size).clamp(0.0, 1.0);
        let beside = o.x + o.w <= n.x || n.x + n.w <= o.x;
        let (x, y) = if beside { (o.x + o.w / 2.0, p.1) } else { (p.0, o.y + o.h / 2.0) };
        s.at = to; s.last = None;
        tell(app, format!("desk.enter({}, {}, {}, {})", part(x, n.x, n.w), part(y, n.y, n.h), n.w / to.scale, n.h / to.scale));
        place(app, &to);
        return 16;
    }

    if s.last != Some(p) && s.at.all.has(p) {
        s.last = Some(p); s.still = 0;
        tell(app, format!("desk.pointer({}, {})", (p.0 - s.at.free.x) / s.at.scale, (p.1 - s.at.free.y) / s.at.scale));
    } else { s.still = s.still.saturating_add(1); }
    if s.still > 120 { 60 } else { 16 }
}

/* ---------- settings and the tray menu ---------- */
fn file(app: &AppHandle) -> Option<PathBuf> { Some(app.path().app_config_dir().ok()?.join("settings.json")) }
fn change(app: &AppHandle, f: impl FnOnce(&mut Settings)) {
    let (set, checking) = { let shared = app.state::<Shared>(); let mut s = shared.lock().unwrap(); f(&mut s.set); s.last = None; (s.set.clone(), s.checking) };
    let json = serde_json::to_string(&set).unwrap();
    tell(app, format!("desk.settings({json})"));
    if checking { return; }
    if let Some(p) = file(app) { let _ = p.parent().map(fs::create_dir_all); let _ = fs::write(p, json); }
    if let (Some(tray), Ok(menu)) = (app.tray_by_id("tray"), menu(app)) { let _ = tray.set_menu(Some(menu)); }
}
fn menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let (set, groups) = { let shared = app.state::<Shared>(); let s = shared.lock().unwrap(); (s.set.clone(), s.groups.clone()) };
    let check = |id: String, name: &str, on: bool| CheckMenuItem::with_id(app, id, name, true, on, None::<&str>);
    let sub = |name: &str, items: Vec<CheckMenuItem<Wry>>| Submenu::with_items(app, name, true, &items.iter().map(|i| i as &dyn IsMenuItem<Wry>).collect::<Vec<_>>());
    let menu = Menu::new(app)?;
    for g in &groups {
        menu.append(&sub(&g.name, g.animals.iter().map(|a| check(format!("animal:{}", a.id), &a.name, a.id == set.animal)).collect::<Result<_, _>>()?)?)?;
    }
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&sub("Size", SIZES.iter().map(|(n, v)| check(format!("size:{v}"), n, *v == set.size)).collect::<Result<_, _>>()?)?)?;
    menu.append(&sub("Speed", SPEEDS.iter().map(|(n, v)| check(format!("speed:{v}"), n, *v == set.speed)).collect::<Result<_, _>>()?)?)?;
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&check("start".into(), "Start with the computer", app.autolaunch().is_enabled().unwrap_or(false))?)?;
    menu.append(&MenuItem::with_id(app, "hide", if set.hidden { "Show" } else { "Hide" }, true, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?)?;
    Ok(menu)
}
fn chosen(app: &AppHandle, id: &str) {
    match id.split_once(':').unwrap_or((id, "")) {
        ("animal", v) => change(app, |s| s.animal = v.into()),
        ("size", v) => change(app, |s| s.size = v.parse().unwrap_or(s.size)),
        ("speed", v) => change(app, |s| s.speed = v.parse().unwrap_or(s.speed)),
        ("start", _) => { let a = app.autolaunch(); let _ = if a.is_enabled().unwrap_or(false) { a.disable() } else { a.enable() }; change(app, |_| ()); }
        ("hide", _) => {
            change(app, |s| s.hidden = !s.hidden);
            let hidden = app.state::<Shared>().lock().unwrap().set.hidden;
            if let Some(w) = window(app) { if hidden { let _ = w.hide(); } else { let _ = w.show(); let _ = w.set_ignore_cursor_events(true); } }
        }
        ("quit", _) => app.exit(0),
        _ => {}
    }
}
// Some Linux desktops show no tray icons. Starting the app a second time asks what to do, so there is always a way out.
fn again(app: &AppHandle) {
    let a = app.clone();
    app.dialog().message("You can also use its icon in the tray.").title("Deskimals is already running")
        .buttons(MessageDialogButtons::OkCancelCustom("Keep it running".into(), "Quit".into())).show(move |keep| if !keep { a.exit(0) });
}

// On a bare Linux desktop without a compositor nothing can be see-through, and the window would black out the whole screen.
#[cfg(target_os = "linux")]
fn see_through(app: &AppHandle) -> bool {
    (0..20).any(|n| {                                                   // right after login it may still be starting
        if n > 0 { thread::sleep(Duration::from_millis(500)); }
        let (tx, rx) = std::sync::mpsc::channel();
        app.run_on_main_thread(move || { let _ = tx.send(gtk::gdk::Screen::default().map_or(false, |s| s.is_composited())); }).is_ok() && rx.recv().unwrap_or(false)
    })
}
#[cfg(not(target_os = "linux"))]
fn see_through(_: &AppHandle) -> bool { true }

/* ---------- called by page/pet.js ---------- */
#[tauri::command(async)]
fn ready(app: AppHandle, groups: Vec<Group>) -> tauri::Result<()> {
    if !see_through(&app) {
        eprintln!("Deskimals needs a compositor, such as picom.");
        let a = app.clone(); app.dialog().message("This desktop cannot show see-through windows. Start a compositor, such as picom, and try again.").title("Deskimals cannot start here").show(move |_| a.exit(1));
        return Ok(());
    }
    { let shared = app.state::<Shared>(); let mut s = shared.lock().unwrap(); if !s.groups.is_empty() { return Ok(()); } s.groups = groups; }
    let on = app.clone();
    app.run_on_main_thread(move || {
        let app = on;
        change(&app, |_| ());
        if let Some(w) = window(&app) { let _ = w.show(); let _ = w.set_ignore_cursor_events(true); }
        let at = app.state::<Shared>().lock().unwrap().at; place(&app, &at);
        let (checking, told) = { let shared = app.state::<Shared>(); let s = shared.lock().unwrap(); (s.checking, s.set.told) };
        let ticker = app.clone();
        thread::spawn(move || loop {                                    // windows may only be touched from the main thread
            let (tx, rx) = std::sync::mpsc::channel(); let a = ticker.clone();
            if ticker.run_on_main_thread(move || { let _ = tx.send(look(&a)); }).is_err() { return; }
            let Ok(ms) = rx.recv() else { return }; thread::sleep(Duration::from_millis(ms));
        });
        if checking { let a = app.clone(); thread::spawn(move || check(&a)); return; }
        if let Ok(m) = menu(&app) {
            let icon = tauri::include_image!("icons/tray.png");
            if let Err(e) = TrayIconBuilder::with_id("tray").icon(icon).tooltip("Deskimals").menu(&m).on_menu_event(|a, e| chosen(a, e.id().as_ref())).build(&app) { eprintln!("No tray icon: {e}"); }
        }
        if wayland() && !told {
            change(&app, |s| s.told = true);
            app.dialog().message("Your desktop uses Wayland, which hides the mouse pointer from apps, so the pet can only follow it over some windows. If your login screen offers an X11 (Xorg) session, everything works there.").title("The pet may not see your mouse").show(|_| ());
        }
    })
}
#[tauri::command]
fn report(app: AppHandle, report: Report) { app.state::<Shared>().lock().unwrap().report = Some(report); }

/* ---------- deskimals --check: leads the pet around and sees whether it follows ---------- */
fn check(app: &AppHandle) {
    let free = app.state::<Shared>().lock().unwrap().at;
    let go = |f: f64| {
        app.state::<Shared>().lock().unwrap().pretend = Some((free.free.x + free.free.w * f, free.free.y + free.free.h * 0.5));
        thread::sleep(Duration::from_secs(5)); let a = app.clone(); let _ = app.run_on_main_thread(move || tell(&a, "desk.report()".into())); thread::sleep(Duration::from_secs(1));
        app.state::<Shared>().lock().unwrap().report.take().unwrap_or_default()
    };
    let (a, b, w, h) = (go(0.2), go(0.8), free.free.w / free.scale, free.free.h / free.scale); let mut bad = 0;
    let mut say = |ok: bool, what: &str, more: String| { println!("{} {what}: {more}", if ok { "ok  " } else { "BAD " }); if !ok { bad = 1; } };
    say((b.w - w).abs() < 3.0 && (b.h - h).abs() < 3.0, "the window covers the screen", format!("{}x{} of {w}x{h}", b.w, b.h));
    say(a.x < w * 0.4 && b.x > w * 0.6, "the pet follows the pointer", format!("{:.0} then {:.0}", a.x, b.x));
    say(b.drawn > 500.0 && b.drawn < b.total * 0.5, "the pet is drawn", format!("{} of {} pixels, in {}", b.drawn, b.total, if b.is3d { "3D".into() } else { format!("2D, {}", b.why) }));
    app.exit(bad);
}

fn main() {
    let checking = std::env::args().any(|a| a == "--check");
    // Under Wayland a window may not place itself or stay on top. Going through X11 brings that back.
    #[cfg(target_os = "linux")]
    if wayland() && std::env::var_os("DISPLAY").is_some() && std::env::var_os("GDK_BACKEND").is_none() { std::env::set_var("GDK_BACKEND", "x11"); }

    let mut app = tauri::Builder::default();
    if !checking { app = app.plugin(tauri_plugin_single_instance::init(|app, _, _| again(app))); }
    app.plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .invoke_handler(tauri::generate_handler![ready, report])
        .setup(move |app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let app = app.handle(); let mut s = State { checking, ..Default::default() };
            if !checking { if let Some(q) = file(app).and_then(|p| fs::read(p).ok()).and_then(|b| serde_json::from_slice(&b).ok()) { s.set = q; } }
            let all = screens(app); let p = pointer(app).unwrap_or_default();
            s.at = all.iter().find(|q| q.all.has(p)).or(all.first()).copied().ok_or("no screen found")?;
            let at = s.at; app.manage::<Shared>(Mutex::new(s));
            #[allow(unused_mut)]
            let mut w = WebviewWindowBuilder::new(app, "pet", WebviewUrl::App("index.html".into())).title("Deskimals").visible(false).transparent(true).decorations(false)
                .shadow(false).always_on_top(true).visible_on_all_workspaces(true).skip_taskbar(true).focused(false).focusable(false)
                .background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled).inner_size(at.free.w / at.scale, at.free.h / at.scale);
            w.build()?; place(app, &at);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Deskimals could not start");
}
