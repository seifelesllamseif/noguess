//! The page as it was built, for this computer's own browser and for whoever is let in. It is part of the program: nobody can ask for a file
//! that is not one of these.
use crate::helpers::secret;
use crate::http::Answer;

const HTML: &str = include_str!("../ui/dist/index.html");
/// Each by its name, packed by build.rs.
const FILES: &[(&str, &[u8])] = include!(concat!(env!("OUT_DIR"), "/files.rs"));

/// The page itself, which holds nothing of any idea yet. Only the person's own says which version this is.
pub fn html(title: &str, version: &str) -> Answer {
    // No script runs in it but its own: they carry a word that is another one each time.
    let own = secret();
    let html = HTML.replace("<title>noguess</title>", &format!("<title>{title}</title>{}", if version.is_empty() { String::new() } else { format!("<meta name=\"version\" content=\"{version}\">") })).replace("<script>", &format!("<script nonce=\"{own}\">"));
    Answer::new(200, "text/html; charset=utf-8", html.into_bytes()).with("Cache-Control", "no-store").with("Content-Security-Policy", &format!(
        "default-src 'none'; script-src 'self' 'nonce-{own}'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob: https://avatars.githubusercontent.com https://gravatar.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"))
}

/// A file of the page. Each has another name once it changes, so a browser asks for it once.
pub fn file(path: &str) -> Option<Answer> {
    let (name, bytes) = FILES.iter().find(|(name, _)| path.strip_prefix("/assets/") == Some(name))?;
    let (is, packed) = match name.rsplit('.').next()? {
        "js" => ("text/javascript; charset=utf-8", true),
        "css" => ("text/css; charset=utf-8", true),
        "svg" => ("image/svg+xml", true),
        "woff2" => ("font/woff2", false),
        _ => ("application/octet-stream", true),
    };
    let answer = Answer::new(200, is, *bytes).with("Cache-Control", "public, max-age=31536000, immutable");
    Some(if packed { answer.with("Content-Encoding", "gzip") } else { answer })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_has_all_it_asks_for_and_only_its_own_scripts_run() {
        let asked = re!(r#"(?:src|href)="([^"]+)""#);
        assert!(asked.captures_iter(HTML).count() > 3);
        for at in asked.captures_iter(HTML) { assert!(file(&at[1]).is_some(), "{} is not there: npm run build in ui/", &at[1]) }
        for (name, _) in FILES { assert!(re!(r"\.(js|css|svg|woff2)$").is_match(name), "{name} is of a kind nobody told a browser about") }
        let given = String::from_utf8(html("An idea", "").body.into_owned()).unwrap();
        assert!(given.contains("<title>An idea</title>"));
        for tag in re!(r"<script[^>]*>").find_iter(&given) { assert!(tag.as_str().contains(" src=\"/assets/") || tag.as_str().contains(" nonce=\""), "{}", tag.as_str()) }
        assert_ne!(html("", "").headers, html("", "").headers, "the word was the same twice");
        for at in ["/index.html", "/assets", "/assets/", "/assets/../index.html", "/licenses.md"] { assert!(file(at).is_none(), "{at}") }
    }
}
