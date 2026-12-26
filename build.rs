//! Packs the page into the program, as a browser takes it: nothing is unpacked here.
use std::path::PathBuf;
use std::{env, fs};
use zopfli::{Format, Options, compress};

fn main() {
    let (root, out) = (PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap()), PathBuf::from(env::var_os("OUT_DIR").unwrap()));
    let page = root.join("ui/dist/assets");
    println!("cargo:rerun-if-changed=ui/dist");
    let mut names: Vec<String> = fs::read_dir(page.as_path()).expect("ui/dist: npm run build in ui/ makes it").map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    names.sort();
    let files = names.iter().map(|name| {
        let mut bytes = fs::read(page.join(name)).unwrap();
        if !name.ends_with(".woff2") { // a font is packed already
            let mut zip = vec![];
            compress(Options::default(), Format::Gzip, &bytes[..], &mut zip).unwrap();
            bytes = zip;
        }
        fs::write(out.join(name), bytes).unwrap();
        format!("({name:?}, include_bytes!({:?})),", out.join(name))
    });
    fs::write(out.join("files.rs"), format!("&[{}]", files.collect::<String>())).unwrap();
}
