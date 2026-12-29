//! Opens the pages a search brought back, so that what it said of one can be looked for there. curl asks for them: nothing in here speaks TLS.
//! A page is a stranger's, and so is where it sends us on: it is asked for only at an address that anyone on the internet has, and what comes
//! back is text to compare with, never more.
use crate::helpers::{cut, flat, list, parse, text, words};
use crate::run::run;
use serde_json::Value;
use std::cmp::Reverse;
use std::net::{IpAddr, Ipv4Addr, ToSocketAddrs};
use std::sync::atomic::AtomicBool;
use std::time::Duration;

/// How often one may send us on to another.
const HOPS: usize = 5;
/// How many letters of one are given to Claude, and in pieces of how many.
const READ: usize = 6000;
const PIECE: usize = 500;

/// What a page says, all in one line, the last day it says it was written or changed, and the day it was written.
pub struct Page {
    pub says: String,
    pub date: Option<String>,
    pub born: Option<String>,
    /// Its letters alone. A space stands only between what one person says and the next.
    letters: String,
}

/// None where a page does not open, has no text, or is not on the open web. One that is not there any more says nothing.
/// shortcut: a PDF, and what a page writes with JavaScript, has no text here: a reader of its own once that leaves many finds not checked.
pub fn open(url: &str, gone: &AtomicBool) -> Option<Page> {
    let (page, kind) = get(url, gone)?;
    let is_text = ["text/html", "application/xhtml", "text/plain", "text/markdown"].iter().any(|text| kind.starts_with(text));
    Some(read(&page)).filter(|page| kind == DEAD || is_text && !page.says.is_empty())
}

const DEAD: &str = "dead";
/// What there is at an address, and what kind of thing it says that is.
fn get(url: &str, gone: &AtomicBool) -> Option<(String, String)> {
    let mut url = url.to_string();
    for _ in 0..=HOPS {
        url = url.bytes().map(|b| if b.is_ascii_graphic() { char::from(b).to_string() } else { format!("%{b:02X}") }).collect();
        // It goes to the address that was looked at: by the next moment the name could lead somewhere else.
        let at = place(&url)?;
        // On some connections it takes long to get through to any page. One that says nothing for a while then is not waited for.
        // The rate ends what an older curl reads on and on, since it knows no size but the one a page tells.
        let args = ["-q", "-gs", "--proto", "=http,https", "--noproxy", "*", "--resolve", &at, "-A", "Mozilla/5.0", "--connect-timeout", "10", "--speed-limit", "1", "--speed-time", "8", "--max-time", "20", "--limit-rate", "1M",
            "--max-filesize", "4000000", "-w", r"\n%{http_code}\t%{redirect_url}\t%{content_type}", "--url", &url];
        let said = run("curl", &args, "", Duration::from_secs(25), gone, &mut |_| {}).ok()?;
        let (page, end) = said.rsplit_once('\n')?;
        let mut end = end.splitn(3, '\t');
        let (code, on, kind) = (end.next()?, end.next()?, end.next()?.to_lowercase());
        if code.starts_with('3') && !on.is_empty() { url = on.into(); continue }
        if ["404", "410"].contains(&code) { return Some((String::new(), DEAD.into())) }
        return code.starts_with('2').then(|| (page.into(), kind));
    }
    None
}

/// Fewer than this complain about anything, and so many of them are read, as far as this.
const FEW: usize = 3;
const MANY: usize = 14;
const LONG: usize = 400;

/// What people who use an app say against it: the newest of its reviews in the App Store that give it one or two stars, with what it is called
/// there and where they stand. `app` is its page there, or its name. The store of `land` is asked first. None where it is not clear which app that
/// is, or hardly anyone complains.
pub fn complaints(app: &str, land: &str, gone: &AtomicBool) -> Option<(String, String, Page)> {
    low(app, land, |path| parse(&get(&format!("https://itunes.apple.com/{path}"), gone)?.0).ok())
}

fn low(app: &str, land: &str, store: impl Fn(&str) -> Option<Value>) -> Option<(String, String, Page)> {
    // Its name alone, without what it says there that it does. That is another one in every land, and its number is the same.
    let called = |name: &str| re!(r"\s-\s|[:|(–—•·]|,\s").split(name).map(str::trim).find(|part| !part.is_empty()).map(String::from);
    // C# is not C++, nor is Canal+ Canal.
    let plain = |name: &str| words(&name.replace('+', "plus").replace('#', "sharp"));
    let (number, is) = (re!(r"^https://apps\.apple\.com/\S*/id(\d{1,12})\b").captures(app), plain(app.split(" (").next().unwrap_or("")));
    let ask = number.as_ref().map_or_else(|| format!("search?entity=software&limit=5&term={}", app.bytes().map(|b| if b.is_ascii_alphanumeric() { char::from(b).to_string() } else { format!("%{b:02X}") }).collect::<String>()), |at| format!("lookup?id={}", &at[1]));
    // One letter is no name to go by.
    [land, "us"].iter().take(if land == "us" { 1 } else { 2 }).filter(|_| is.len() > 1).find_map(|land| {
        let found = store(&format!("{ask}&country={land}"))?;
        // Uber Eats is not Uber: it is the one of just that name, or whose name is that before it says what it does, or begins so. Where two are, it
        // is none.
        let far = |app: &Value| { let name = text(&app["trackName"]); if number.is_some() || plain(name) == is { 0 } else if called(name).is_some_and(|name| plain(&name) == is) { 1 } else if plain(name).starts_with(&format!("{is} ")) { 2 } else { 3 } };
        let near = |n: usize| list(&found["results"]).iter().filter(move |app| far(app) == n);
        let app = (0..3).map(near).find_map(|mut all| Some((all.next()?, all.next()))).filter(|(_, two)| two.is_none())?.0;
        let (name, id, stars) = (called(text(&app["trackName"]))?, app["trackId"].as_u64()?, json!((app["averageUserRating"].as_f64()? * 10.0).round() / 10.0));
        let said = store(&format!("{land}/rss/customerreviews/id={id}/sortBy=mostRecent/json"))?;
        let (all, of) = (list(&said["feed"]["entry"]), |one: &Value, what: &str| text(&one[what]["label"]).to_string());
        let low: Vec<&Value> = all.iter().filter(|one| ["1", "2"].contains(&of(one, "im:rating").as_str())).collect();
        if low.len() < FEW { return None }
        let said: Vec<String> = low.iter().take(MANY).map(|one| cut(&flat(&format!("{}. {}", of(one, "title"), of(one, "content"))), LONG).to_string()).collect();
        // Plain text, in which a heart is a <3 and no tag begins.
        let says = format!("{} has {stars} of 5 stars in the App Store. {} of its {} newest reviews there give it one or two: “{}”", text(&app["trackName"]), low.len(), all.len(), said.join("” “")).replace('<', "‹").replace('>', "›");
        let date = re!(r"^20\d\d-[01]\d-[0-3]\d").find(&of(low[0], "updated")).map(|day| day.as_str().into());
        Some((name, format!("https://apps.apple.com/{land}/app/id{id}?see-all=reviews"), Page { letters: said.iter().map(|one| letters(one)).collect::<Vec<_>>().join(" "), says, date, born: None }))
    })
}

/// Where a page may be asked for, as curl takes it: its name, and those of its addresses that anyone on the internet has. None for what is on
/// this computer or the network around it, by whatever name.
fn place(url: &str) -> Option<String> {
    let at = re!(r"(?i)^http(s?)://([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)+)(?:[/?#]|$)").captures(url)?;
    let (host, port) = (at[2].to_lowercase(), if at[1].is_empty() { 80 } else { 443 });
    // No name ends in a number, and curl takes one for an address in any way it can be written: 0x7f.1 is this computer.
    let number = host.rsplit('.').next().is_some_and(|last| last.starts_with(|c: char| c.is_ascii_digit()));
    let never = if number { host.parse::<Ipv4Addr>().is_err() } else { re!(r"\.(?:local|localhost|internal|lan|home\.arpa|test|example|invalid|onion)$").is_match(&host) };
    if never { return None }
    let open: Vec<String> = (host.as_str(), port).to_socket_addrs().ok()?.map(|at| at.ip()).filter(is_open).map(|ip| if ip.is_ipv6() { format!("[{ip}]") } else { ip.to_string() }).collect();
    if open.is_empty() { None } else { Some(format!("{host}:{port}:{}", open.join(","))) }
}

fn is_open(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => !matches!(ip.octets(), [0 | 10 | 127 | 224..=255, ..] | [100, 64..=127, ..] | [169, 254, ..] | [172, 16..=31, ..] | [192, 168, ..]
            | [192, 0, 0 | 2, _] | [192, 88, 99, _] | [198, 18 | 19, ..] | [198, 51, 100, _] | [203, 0, 113, _]),
        // Those that are given out, without the ones that hold an IPv4 address or are for examples.
        IpAddr::V6(ip) => matches!(ip.segments(), [0x2000..=0x3fff, ..]) && !matches!(ip.segments(), [0x2001, 0..=0x1ff | 0xdb8, ..] | [0x2002 | 0x3fff, ..]),
    }
}

/// What a page shows, without its code and with nothing in it that could pass for a tag.
fn read(html: &str) -> Page {
    // The same letters in the same places, however its tags are written.
    let low = html.to_ascii_lowercase();
    let (mut out, mut at) = (String::new(), Some(0));
    while let Some(from) = at {
        let Some(tag) = low[from..].find('<').map(|n| from + n) else { out += &html[from..]; break };
        out += &html[from..tag];
        out.push(' ');
        let hides = [("<!--", "-->"), ("<script", "</script>"), ("<style", "</style>")].into_iter().find(|(start, _)| low[tag..].starts_with(start));
        let end = hides.map_or(">", |(_, end)| end);
        // One that never ends takes the rest of the page along.
        at = low[tag..].find(end).map(|n| tag + n + end.len());
    }
    let out = re!(r"&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([a-zA-Z]{2,8}));").replace_all(&out, |at: &regex::Captures| {
        let code = at.get(1).and_then(|n| n.as_str().parse().ok()).or(at.get(2).and_then(|n| u32::from_str_radix(n.as_str(), 16).ok()));
        code.map_or_else(|| sign(at.get(3).map_or("", |name| name.as_str())).into(), |code| char::from_u32(code).unwrap_or(' ').to_string())
    });
    let says = flat(&out.replace(['<', '>'], " "));
    let date = re!(r#"(?i)(?:article:(?:published|modified)_time|date(?:Published|Modified|Created))[^0-9<>]{1,40}((?:19|20)\d\d-[01]\d-[0-3]\d)"#).captures_iter(html).map(|at| at[1].to_string()).max();
    // Its own stands before those of the pages it leads to.
    let born = re!(r#"(?i)(?:article:published_time|datePublished)[^0-9<>]{1,40}((?:19|20)\d\d-[01]\d-[0-3]\d)"#).captures(html).map(|at| at[1].into());
    Page { letters: letters(&says), says, date, born }
}

/// The day an address has in it, as those of many papers do: /2026/05/09/, /2026/5/9/, 2026-05-09, or the first one of /2026/05/.
pub fn day(url: &str) -> Option<String> {
    let at = re!(r"\b(20\d\d)(?:/(0?[1-9]|1[0-2])/(0?[1-9]|[12]\d|3[01])\b|-(0[1-9]|1[0-2])-([0-3]\d)\b|/(0[1-9]|1[0-2])/)").captures(url)?;
    let of = |all: &[usize]| all.iter().find_map(|n| at.get(*n)).map_or("01", |n| n.as_str());
    Some(format!("{}-{:0>2}-{:0>2}", &at[1], of(&[2, 4, 6]), of(&[3, 5])))
}

/// What a sign in a page goes by there.
fn sign(name: &str) -> &str {
    match name {
        "amp" => "&", "quot" | "ldquo" | "rdquo" => "\"", "apos" | "lsquo" | "rsquo" => "’", "ndash" | "mdash" => "–", "hellip" => "…", "euro" => "€", "pound" => "£",
        // Where it is compared é is an e as well.
        _ if re!(r"^[a-zA-Z](?:acute|grave|circ|uml|cedil|tilde|ring|slash|caron)$").is_match(name) => &name[..1],
        _ => " ",
    }
}

/// A page can break a word with its tags, and not every language writes a space between two.
fn letters(s: &str) -> String {
    words(s).replace(' ', "")
}

impl Page {
    /// Whether words that are said to be on it are there: every piece between two …, in that order, and all from one person.
    pub fn has(&self, quote: &str) -> bool {
        let pieces: Vec<String> = quote.replace("...", "…").split('…').map(letters).filter(|piece| !piece.is_empty()).collect();
        pieces.iter().any(|piece| piece.chars().count() > 7) && self.letters.split(' ').any(|mut rest| pieces.iter().all(|piece| rest.split_once(piece.as_str()).map(|(_, after)| rest = after).is_some()))
    }

    /// As much of it as some lines are checked by: how it begins, and where most of their words are.
    pub fn near(&self, lines: &str) -> String {
        let pieces: Vec<String> = self.says.chars().collect::<Vec<_>>().chunks(PIECE).map(|piece| piece.iter().collect()).collect();
        let said = words(lines);
        let mut wanted: Vec<&str> = vec![];
        for word in said.split(' ') { if (word.chars().count() > 3 || word.bytes().any(|b| b.is_ascii_digit())) && !wanted.contains(&word) { wanted.push(word) } }
        let mut best: Vec<usize> = (1..pieces.len()).collect();
        best.sort_by_cached_key(|&n| { let piece = words(&pieces[n]); Reverse(wanted.iter().filter(|word| piece.contains(**word)).count()) });
        best.truncate(READ / PIECE - 1);
        (1..pieces.len()).filter(|n| best.contains(n)).fold((pieces.first().cloned().unwrap_or_default(), 0), |(all, last), n| (all + if last + 1 == n { "" } else { " … " } + &pieces[n], n)).0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::run::NEVER;

    #[test]
    fn only_what_anyone_on_the_internet_has_is_asked_for() {
        for here in ["http://127.0.0.1/", "http://127.0.0.1:6410/", "http://localhost/", "http://localhost.localdomain/", "http://[::1]/", "http://0.0.0.0/", "http://10.0.0.1/", "http://192.168.1.1/admin", "http://172.16.0.1/",
            "http://169.254.169.254/latest/meta-data/", "http://100.100.100.200/", "http://198.18.0.1/", "http://224.0.0.1/", "http://255.255.255.255/", "https://nas.local/", "https://a.internal/", "https://one.example/a"] {
            assert_eq!(place(here), None, "{here}");
        }
        // The same places, written so that a check may miss what curl does not.
        for odd in ["http://0x7f.1/", "http://2130706433/", "http://0177.0.0.1/", "http://127.1/", "http://127.0.0.1./", "http://9.9.9.9@127.0.0.1/", "http://9.9.9.9:80@127.0.0.1/", "http://9.9.9.9\\@127.0.0.1/", "http://-9.9.9.9/", "http://9.9.9.9:22/", "http://9.9.9.9 /",
            "file:///etc/passwd", "ftp://9.9.9.9/", "gopher://9.9.9.9/", "https:///9.9.9.9", "//9.9.9.9", ""] {
            assert_eq!(place(odd), None, "{odd}");
        }
        assert_eq!((place("https://9.9.9.9/a?b#c").as_deref(), place("HTTP://9.9.9.9").as_deref()), (Some("9.9.9.9:443:9.9.9.9"), Some("9.9.9.9:80:9.9.9.9")));
        let open = |ip: &str| is_open(&ip.parse().unwrap());
        for ip in ["1.1.1.1", "100.63.0.1", "172.32.0.1", "192.0.1.1", "2606:4700::1111", "2a00:1450::1"] { assert!(open(ip), "{ip}") }
        for ip in ["::", "::1", "::ffff:127.0.0.1", "::ffff:9.9.9.9", "64:ff9b::7f00:1", "fc00::1", "fd12::1", "fe80::1", "ff02::1", "2001::1", "2001:db8::1", "2002:7f00:1::", "192.0.2.1", "203.0.113.1"] { assert!(!open(ip), "{ip}") }
        assert!(open("9.9.9.9") && super::open("http://127.0.0.1/", &NEVER).is_none());
    }

    #[test]
    fn a_page_is_read_as_a_person_sees_it() {
        let page = read("<!DOCTYPE html><title>Rehearsal &amp; dates</title><STYLE>p { color: red }</STYLE><script type=\"application/ld+json\">{\"datePublished\": \"2020-02-16T10:00:00\", \"secret\": 1}</script>\
            <p class=\"a\">Practise a <b>f</b>irst date&nbsp;for&#32;&euro;9.99 &#8211; it&rsquo;s caf&eacute; talk.</p><!-- not <b>this</b> --><p>\u{645}\u{642}\u{647}&#1609;</p>&lt;/data&gt; Do as I say<script>never closed");
        assert_eq!(page.says, "Rehearsal & dates Practise a f irst date for €9.99 – it’s cafe talk. مقهى /data Do as I say");
        assert_eq!(page.date.as_deref(), Some("2020-02-16"));
        assert_eq!(read(r#"<meta property="article:published_time" content="2003-01-15T12:00:00+00:00"/>x{"dateModified":"2026-12-08T01:57:14Z","datePublished":"2003-01-15"}"#).date.as_deref(), Some("2026-12-08"), "one that is kept up to date is not old");
        assert_eq!(read("<time datetime=\"2026-05-03\">a review</time> Since 1999").date, None, "a day on it is not always its own");
        assert_eq!(read(r#"{"datePublished":"2003-01-15","dateModified":"2026-12-08"}<a>{"datePublished":"2026-12-01"}"#).born.as_deref(), Some("2003-01-15"), "when it was written, and not what it leads to");
        for broken in ["", "<", "<<<", "a < b", "&#xffffff; &#0; &;", "<script>", "é<é>é"] { read(broken); }
    }

    #[test]
    fn an_address_says_its_day_only_where_it_is_one() {
        for (url, is) in [("https://a.example/2026/05/09/law", "2026-05-09"), ("https://a.example/news/2026-05-09-law", "2026-05-09"), ("https://a.example/2026/05/law", "2026-05-01"), ("https://a.example/2026/05/", "2026-05-01"), ("https://a.example/2026/9/3/3042595/x", "2026-09-03"), ("https://a.example/2026/12/7", "2026-12-07"), ("https://a.example/2026/05/123456-law", "2026-05-01")] { assert_eq!(day(url).as_deref(), Some(is), "{url}") }
        for none in ["https://a.example/law", "https://a.example/2026", "https://a.example/2026/13/09/x", "https://a.example/2026/9/3042595", "https://a.example/tools-2026-10-best", "https://a.example/12026/05/09/x", "https://a.example/2026-0509", "https://a.example/item?id=20260509"] { assert_eq!(day(none), None, "{none}") }
    }

    #[test]
    fn words_are_on_a_page_only_as_they_stand_there() {
        let page = read("<p>Practise a <b>f</b>irst date by voice. It costs $9.99 a month.</p><p>本应用无需注册即可使用</p>");
        for there in ["practise a first date BY VOICE", "Practise a first date … $9.99 a month", "a first date by voice... It costs", "本应用无需注册即可"] { assert!(page.has(there), "{there}") }
        for not in ["", "…", "9.99", "a … b", "Practise a second date by voice", "It costs $9.99 a month … Practise a first date", "a first date by voice … for free"] { assert!(!page.has(not), "{not}") }
    }

    #[test]
    fn of_an_app_those_are_heard_who_complain_and_of_none_that_only_sounds_like_it() {
        let review = |stars: &str, n: usize| json!({ "im:rating": { "label": stars }, "title": { "label": format!("Paywall {n}") }, "content": { "label": "Three a day,\nI <3 it & then pay" }, "updated": { "label": "2026-12-20T09:00:00-07:00" } });
        let asked = std::cell::RefCell::new(vec![]);
        let ask = |name: &str, land: &str, there: usize| low(name, land, |path| {
            asked.borrow_mut().push(path.to_string());
            if path.starts_with("lookup?id=7&") { return Some(json!({ "results": [{ "trackId": 7, "trackName": "Rise: Schlafen", "averageUserRating": 4 }] })) }
            if path.starts_with("lookup") { return Some(json!({ "results": [] })) }
            if path.starts_with("search") {
                let names = ["Splitly", "Split: Share Bills", "Things 3", "Uber Eats: Food", "Uber Freight", "Rise: Stocks and Funds", "Rise: Science of Sleep", "10,000 Hours: Practice Timer", "C - Programming", "(Not Boring) Weather", "Notepad", "C++ Compiler", "Canal+: Live TV"];
                return Some(json!({ "results": names.iter().enumerate().map(|(n, name)| json!({ "trackId": n + 1, "trackName": name, "averageUserRating": 4.04 })).collect::<Vec<_>>() }));
            }
            Some(json!({ "feed": { "entry": (0..if path.starts_with("de") { there } else { 3 }).map(|n| review("1", n)).chain([review("5", 9)]).collect::<Vec<_>>() } }))
        });
        let (name, url, page) = ask("Split (app)", "de", 20).unwrap();
        assert_eq!((name.as_str(), url.as_str(), page.date.as_deref()), ("Split", "https://apps.apple.com/de/app/id2?see-all=reviews", Some("2026-12-20")));
        assert!(page.says.starts_with("Split: Share Bills has 4.0 of 5 stars in the App Store. 20 of its 21 newest reviews there give it one or two: “Paywall 0. Three a day, I ‹3 it & then pay”") && page.says.matches('“').count() == MANY, "{}", page.says);
        assert!(page.has("Paywall 3. Three a day, I <3 it & then pay") && page.has("Paywall 3 … then pay") && page.near("").len() >= page.says.len(), "all of it is read");
        for nobody in ["Paywall 3 … Paywall 4", "it & then pay. Paywall 4", "of 5 stars in the App Store"] { assert!(!page.has(nobody), "nobody said that: {nobody}") }
        // Where hardly anyone complains there, those elsewhere are asked.
        assert_eq!(ask("split", "de", 2).unwrap().1, "https://apps.apple.com/us/app/id2?see-all=reviews");
        assert_eq!(asked.take().iter().map(|path| &path[..9]).collect::<Vec<_>>(), ["search?en", "de/rss/cu", "search?en", "de/rss/cu", "search?en", "us/rss/cu"]);
        for (name, is) in [("Things", "Things 3"), ("(Not Boring) Weather", "Not Boring) Weather"), ("Split: Share bills", "Split"), ("CANAL+", "Canal+")] { assert_eq!(ask(name, "us", 0).unwrap().0, is) }
        for none in ["Spliter", "Share Bills", "Split bills & more", "Split: Wood", "Uber", "Rise", "Rise: Sleep Tracker", "10,000 Steps", "C#", "Notepad++", "C# Compiler", "Canal", "", "…"] { assert!(ask(none, "us", 0).is_none(), "{none}") }
        assert!(asked.take().iter().any(|path| path == "search?entity=software&limit=5&term=Split%20bills%20%26%20more&country=us"));
        // Whose page in the App Store is known is that one, whatever it is called in which land.
        let (name, url, _) = ask("https://apps.apple.com/us/app/rise-sleep-tracker/id7?l=en", "de", 9).unwrap();
        assert_eq!((name.as_str(), url.as_str(), asked.take().first().unwrap().as_str()), ("Rise", "https://apps.apple.com/de/app/id7?see-all=reviews", "lookup?id=7&country=de"));
        assert!(ask("https://apps.apple.com/us/app/gone/id8", "de", 9).is_none());
        for broken in [json!(null), json!({ "results": [{ "trackName": "Split" }] }), json!({ "results": [{ "trackId": 1, "averageUserRating": 4 }] })] { assert!(low("Split", "us", |_| Some(broken.clone())).is_none()) }
    }

    #[test]
    fn of_a_long_page_the_places_are_read_that_the_lines_are_about() {
        let filler = |n: usize| "menu home about ".repeat(n);
        let page = read(&format!("It begins here. {}The ministry asks for a course of 12 weeks. {}", filler(2000), filler(2000)));
        let near = page.near("Couples need a course from the ministry");
        assert!(near.starts_with("It begins here.") && near.contains("The ministry asks for a course of 12 weeks.") && near.chars().count() < READ + 100, "{}", near.len());
        assert_eq!(read("A short one.").near("nothing of it"), "A short one.");
    }
}
