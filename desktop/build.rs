// Gathers the page before every build: the same scripts as the wallpaper, in the same order, plus page/pet.js.
// The list comes from the main index.html, so new animals join by themselves.
use std::{fs, path::Path};

fn main() {
    let (root, page) = (Path::new(".."), Path::new("page"));
    let index = fs::read_to_string(root.join("index.html")).expect("the main index.html");
    let names: Vec<&str> = index.split("<script src=\"src/").skip(1).filter_map(|s| s.split('"').next()).filter(|n| *n != "demo.js").collect();
    assert!(names.contains(&"main.js"), "index.html does not look as expected");

    let _ = fs::remove_dir_all(page.join("src"));
    fs::create_dir_all(page.join("src")).unwrap();
    let mut tags = String::new();
    for n in names {
        fs::copy(root.join("src").join(n), page.join("src").join(n)).unwrap();
        tags += &format!("<script src=\"src/{n}\"></script>\n");
    }
    fs::write(page.join("index.html"), format!(r#"<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Deskimals</title>
<style>
  html, body {{ margin: 0; height: 100%; overflow: hidden; background: transparent !important; }}
  canvas {{ position: fixed; left: 0; top: 0; will-change: transform; pointer-events: none; }}
  #fg {{ z-index: 1; }}
</style>
</head>
<body>
<canvas id="toy"></canvas>
<canvas id="fg"></canvas>
{tags}<script src="pet.js"></script>
</body>
</html>
"#)).unwrap();

    for p in ["../index.html", "../src", "page/pet.js"] { println!("cargo:rerun-if-changed={p}"); }
    tauri_build::build();
}
