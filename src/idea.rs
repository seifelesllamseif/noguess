//! What an idea is here: versions that grow out of each other. Its score is counted from its lines, and nobody rates it. It is kept as the JSON
//! it is saved as, so what a newer noguess wrote into one is still there once this one changed it.
use crate::helpers::{flat, list, now, push, text, words};
use serde_json::Value;

/// The parts of an idea in their order, and what each is called: in ui/idea.ts too.
pub const PARTS: [(&str, &str); 7] = [
    ("problem", "The problem"), ("who", "Who it is for"), ("what", "What it is"), ("instead", "What they use today"), ("why", "Why they would switch"), ("risk", "What must be true"),
    ("hard", "What is hard to copy"),
];
pub const STATES: [&str; 4] = ["shaping", "parked", "dropped", "building"];

pub fn is_part(x: &Value) -> bool {
    PARTS.iter().any(|(part, _)| x == part)
}

pub fn version(idea: &Value, id: i64) -> Result<&Value, String> {
    list(&idea["versions"]).iter().find(|v| v["id"] == id).ok_or("That version is gone".into())
}

pub fn version_mut(idea: &mut Value, id: i64) -> Result<&mut Value, String> {
    idea["versions"].as_array_mut().into_iter().flatten().find(|v| v["id"] == id).ok_or("That version is gone".into())
}

pub fn points(v: &Value) -> &[Value] {
    list(&v["sheet"]["points"])
}

/// What a line weighs: nothing while it is a guess, half of one where only the person says so, one where a page or someone else does, and two where it
/// is what people really did.
fn weight(p: &Value) -> f64 {
    if p["basis"] == "guess" { 0.0 } else if p["from"] == "try" || p["from"] == "seen" { 2.0 } else if p["basis"] == "found" || !p["by"].is_null() { 1.0 } else { 0.5 }
}

/// How full each part is, from 0 to nearly 1: what speaks for it, of all that is known of it and a little nobody knows. The person's own word counts
/// once, however often they say it, and so do a page, somebody else, and all that speaks against it, by its strongest line. Null where nothing is
/// said about it yet.
pub fn fills(v: &Value) -> Value {
    PARTS.iter().map(|(part, _)| {
        let (mut full, mut yes, mut no, mut had) = (Value::Null, 0.0, 0f64, vec![]);
        for p in points(v).iter().filter(|p| p["part"] == *part) {
            let (w, of) = (weight(p), ["by", "url", "text"].iter().find_map(|key| p[*key].as_str()));
            let of = of.filter(|_| w >= 1.0);
            if p["against"] == true { no = no.max(w) } else if w > 0.0 && !had.contains(&of) { yes += w; had.push(of) }
            full = json!(yes / (yes + no + 0.5));
        }
        full
    }).collect()
}

/// What was asked when they went another way.
pub const WAY: &str = "Which direction?";
/// The versions since they last went another way, this one first: what was found before that was about another idea.
pub fn leg<'a>(idea: &'a Value, v: &'a Value) -> Vec<&'a Value> {
    let ways = |v: &Value| list(&v["words"]).iter().filter(|w| w["asked"] == WAY).count();
    roots(idea, v).into_iter().take_while(|x| ways(x) == ways(v)).collect()
}

/// The score of a version, from 0 to 100: how full its flower is. Null until the web was searched for it, and what was found is worked in. What
/// one more search found changes nothing until then.
pub fn score(idea: &Value, v: &Value) -> Value {
    let Some(web) = research(idea, v).filter(|_| v["sheet"].is_object()) else { return Value::Null };
    // An earlier noguess did not say that it did, but its lines do: those that are one of these finds.
    let worked = |x: &Value| x["used"] == true || points(x).iter().any(|p| p["basis"] == "found" && p["now"] != true && finds(web).any(|(_, f)| f["url"] == p["url"]));
    if finds(web).next().is_some() && !leg(idea, v).into_iter().any(worked) { return Value::Null }
    json!((100.0 * list(&fills(v)).iter().filter_map(Value::as_f64).sum::<f64>() / PARTS.len() as f64).round() as u8)
}

/// All they answered so far, in any version, or put off: nothing of it is asked again.
pub fn asked_so_far(idea: &Value) -> Vec<Value> {
    list(&idea["versions"]).iter().flat_map(|v| list(&v["questions"])).filter(|q| q["done"] == true).chain(list(&idea["open"])).cloned().collect()
}
/// The parts there is something to ask them about: they said nothing of it themselves, and had no question about it since they last went
/// another way. So there is an end to it, and also where nothing more came to anybody's mind.
pub fn quiet(idea: &Value, v: &Value) -> Vec<&'static str> {
    if v["asked"] == true { return vec![] }
    let leg = leg(idea, v);
    let said = |part: &str| points(v).iter().any(|p| p["part"] == *part && p["basis"] == "said" && p["by"].is_null());
    let asked = |part: &str| leg.iter().flat_map(|x| list(&x["questions"])).any(|q| q["done"] == true && q["part"] == *part);
    PARTS.iter().map(|(part, _)| *part).filter(|part| !said(part) && !asked(part)).collect()
}

/// The next of the tries that were found takes the place of the one they do not want, which is the last of them from then on. Where that was the
/// only one there is none any more.
pub fn another(idea: &mut Value) {
    let Some(mut it) = idea.as_object_mut().and_then(|idea| idea.shift_remove("try")) else { return };
    let mut all = list(&it["more"]).to_vec();
    if all.is_empty() { return }
    if let Some(it) = it.as_object_mut() { for key in ["more", "since"] { it.shift_remove(key); } }
    all.push(it);
    let mut next = all.remove(0);
    (next["at"], next["more"]) = (now().into(), all.into());
    idea["try"] = next;
}

/// What was asked when the answer came out of a project's map.
pub const MAPPED: &str = "What does its nomiss map say?";
const RIGHT: &str = "Is this right?";

/// The person says a guess is right, or that it is a guess after all: what they said with a press they can take back, words of their own not.
/// Who else calls it right goes on doing so.
pub fn confirm(v: &mut Value, n: usize, said: &str, right: bool) -> Result<(), String> {
    let press = json!({ "asked": RIGHT, "said": said });
    let pressed = |w: &Value| w["asked"] == RIGHT && w["said"] == said;
    let was = list(&v["words"]).iter().any(pressed);
    let point = v.pointer_mut(&format!("/sheet/points/{n}")).filter(|p| p["text"] == said && if right { p["basis"] == "guess" } else { was });
    let point = point.and_then(Value::as_object_mut).ok_or("That line changed meanwhile")?;
    point.insert("basis".into(), if right { "said" } else { "guess" }.into());
    for key in ["by", "night"] { point.shift_remove(key); }
    if right { push(&mut v["words"], press) } else if let Some(all) = v["words"].as_array_mut() { all.retain(|w| *w != press) }
    Ok(())
}

/// The guesses others call right are known from them now, and what they said of those is done with. Each who says so is kept, not only the first.
pub fn agree(idea: &mut Value, id: i64) -> Result<(), String> {
    let (left, right): (Vec<Value>, Vec<Value>) = list(&idea["heard"]).iter().cloned().partition(|h| !text(&h["said"]).is_empty());
    let v = version_mut(idea, id)?;
    for h in right {
        if agrees(v, text(&h["by"]), &h["about"]) { continue }
        let mut all = v.pointer_mut("/sheet/points").and_then(Value::as_array_mut).into_iter().flatten();
        let Some(point) = all.find(|p| p["text"] == h["about"]) else { continue };
        if point["basis"] == "guess" { (point["basis"], point["by"]) = ("said".into(), h["by"].clone()) }
        push(&mut v["words"], json!({ "asked": RIGHT, "said": h["about"], "by": h["by"] }));
    }
    idea["heard"] = left.into();
    Ok(())
}

/// Whether someone who was shown the idea called a line of it right, as far as that was taken in.
pub fn agrees(v: &Value, who: &str, line: &Value) -> bool {
    list(&v["words"]).iter().any(|w| w["asked"] == RIGHT && w["said"] == *line && w["by"] == who)
}

/// A version and those it grew out of, back to the first.
pub fn roots<'a>(idea: &'a Value, v: &'a Value) -> Vec<&'a Value> {
    let all = list(&idea["versions"]);
    std::iter::successors(Some(v), |at| all.iter().find(|x| x["id"] == at["parent"])).take(all.len() + 1).collect()
}

fn nearest<'a>(idea: &'a Value, v: &'a Value, what: &str) -> Option<&'a Value> {
    roots(idea, v).into_iter().map(|x| &x[what]).find(|it| it.is_object() || !list(it).is_empty())
}
/// The research a version stands on: its own, or that of the nearest version it grew out of, up to where they went another way.
pub fn research<'a>(idea: &'a Value, v: &'a Value) -> Option<&'a Value> {
    leg(idea, v).into_iter().map(|x| &x["research"]).find(|it| it.is_object())
}
/// Its numbers, in the same way.
pub fn numbers<'a>(idea: &'a Value, v: &'a Value) -> Option<&'a Value> {
    nearest(idea, v, "numbers")
}
/// Its brief, line by line.
pub fn brief<'a>(idea: &'a Value, v: &'a Value) -> &'a [Value] {
    nearest(idea, v, "brief").map_or(&[], list)
}

/// What one version says that another does not: what is new in it, what was a guess and is known now, and what is gone.
pub struct Since<'a> { pub fresh: Vec<&'a Value>, pub sure: Vec<&'a Value>, pub gone: Vec<&'a Value> }
pub fn since<'a>(was: &'a Value, is: &'a Value) -> Since<'a> {
    let same = |p: &Value, all: &'a [Value]| all.iter().find(|x| x["part"] == p["part"] && x["text"] == p["text"]);
    let (before, after) = (points(was), points(is));
    Since {
        fresh: after.iter().filter(|p| same(p, before).is_none_or(|had| p["basis"] == "guess" && had["basis"] != "guess")).collect(),
        sure: after.iter().filter(|p| p["basis"] != "guess" && same(p, before).is_some_and(|had| had["basis"] == "guess")).collect(),
        gone: before.iter().filter(|p| same(p, after).is_none()).collect(),
    }
}

/// What a search found, list by list.
pub const FINDS: [&str; 4] = ["others", "support", "against", "answers"];

/// The same one after the other: Claude is told each by its number, and gives that back.
pub fn finds(found: &Value) -> impl Iterator<Item = (&'static str, &Value)> {
    FINDS.iter().flat_map(|kind| list(&found[kind]).iter().map(move |f| (*kind, f)))
}

/// None of what a search found could be checked on its page (copied in ui/src/idea.ts).
pub fn blind(found: &Value) -> bool {
    finds(found).next().is_some() && finds(found).all(|(_, f)| f["quote"].is_null())
}

/// A number Claude gives, counted from one, as a place in a list.
pub fn nth(n: &Value) -> Option<usize> {
    n.as_u64().or(text(n).parse().ok()).and_then(|n| (n as usize).checked_sub(1))
}

/// A find in one line, for Claude and for a map.
pub fn line(kind: &str, f: &Value) -> String {
    let how = match kind { "others" => "Does this already", "support" => "For it", "against" => "Against it", _ => "Looked up" };
    let of = [&f["name"], &f["q"]].map(text).into_iter().find(|of| !of.is_empty()).map_or(String::new(), |of| format!(", \"{of}\""));
    format!("{how}{of}: {}", text(&f["text"]))
}

/// The same as a line of the idea, which names what it is about.
fn shows(f: &Value) -> String {
    let (name, says) = (text(&f["name"]), text(&f["text"]));
    if f["name"] == f["url"] || says.contains(name) { says.into() } else { format!("{name}: {says}") }
}

/// Whether a line only says that something is not known, which is no fact on whatever page it stands. These words are English: in any other
/// language it is Claude who says so, once it read the page.
fn is_unknown(says: &str) -> bool {
    re!(r"\b(?:(?:un(?:known|confirmed|proven|verified|clear)|nobody knows|not (?:yet )?(?:been )?(?:known|confirmed|proven|verified|clear|found)|(?:could|did|can|do)(?: ?not|n t) (?:find|confirm|verify))|no .{1,80} (?:was|were|is|are|been) (?:known|confirmed|proven|verified|found))\b").is_match(&words(says))
}

/// A new search adds to what was found before: what stands on an earlier find must keep it. One that nobody checked gives way to what the same
/// page is found to say now.
pub fn add(before: Option<&Value>, mut found: Value) -> Value {
    let Some(before) = before else { return found };
    for kind in FINDS {
        let had: Vec<Value> = list(&before[kind]).iter().filter(|x| !finds(&found).any(|(_, y)| y["url"] == x["url"] && (y["text"] == x["text"] || x["quote"].is_null()))).cloned().collect();
        for x in had { push(&mut found[kind], x) }
    }
    if text(&found["gap"]).is_empty() { found["gap"] = before["gap"].clone() }
    found
}

/// Whose some words are, and how a line says so: those the person wrote come first, which alone can tell what they saw, and then those they only
/// said yes to.
type Of<'a> = (u8, &'static str, &'a str);

/// The first three lines of a list that say something.
pub fn three(all: &Value) -> Vec<&str> {
    list(all).iter().map(text).filter(|x| !x.is_empty()).take(3).collect()
}

/// Claude gives with each point what it stands on, and that alone says what it is. A point is said when the words it gives are in what the
/// person said. It is found when it is a find, which speaks for itself, and that has its page's own words with it. Whatever Claude makes of a
/// find is a guess beside its link, and all else is a guess. What does this already is what they use today, and speaks against the idea.
pub fn settle(raw: &Value, said: &[Value], found: Option<&Value>) -> Value {
    let said: Vec<(String, Of)> = said.iter().map(|w| {
        let yes = [RIGHT, WAY].into_iter().chain(BRIEF.map(|(_, name)| name)).any(|asked| w["asked"] == asked);
        let of = if let Some(by) = w["by"].as_str().filter(|by| !by.is_empty()) { (2, "by", by) } else if w["tried"] == true { (3, "from", "try") } else if w["asked"] == MAPPED { (4, "from", "map") } else { (yes as u8, "from", "seen") };
        (format!(" {} ", words(text(&w["said"]))), of)
    }).collect();
    let finds: Vec<(&str, &Value)> = found.into_iter().flat_map(finds).collect();
    let points: Vec<Value> = list(&raw["points"]).iter().filter(|p| is_part(&p["part"])).filter_map(|p| {
        let (own, quote, of) = (text(&p["text"]), flat(text(&p["quote"])), |key: &str| nth(&p[key]).and_then(|n| finds.get(n)));
        let (find, shown) = (of("find"), of("find").map(|(_, f)| shows(f)).unwrap_or_default());
        if own.is_empty() && shown.is_empty() { return None }
        let mut point = json!({ "part": p["part"], "text": own, "basis": "guess" });
        // Their own words first: only what they did not say themselves is said by someone else, or by the map.
        // So few letters are found in anything: they are theirs only as a whole answer, such as "me" or "no".
        let (is, short) = (format!(" {} ", words(&quote)), words(&quote).chars().count() < 4);
        let theirs = said.iter().filter(|(says, _)| !own.is_empty() && is != "  " && if short { *says == is } else { says.contains(&is) });
        if let Some((_, (whose, how, who))) = theirs.min_by_key(|(_, (whose, ..))| *whose) {
            (point["basis"], point["quote"]) = ("said".into(), quote.into());
            if *whose > 1 || *whose == 0 && p["seen"] == true { point[*how] = (*who).into() }
        } else if let Some((kind, f)) = find.or(of("after")) {
            for key in ["url", "date", "quote"] { if !f[key].is_null() { point[key] = f[key].clone() } }
            if find.is_some() { point["text"] = shown.as_str().into() }
            if find.is_some() && !text(&f["quote"]).is_empty() && f["unknown"] != true && !is_unknown(&shown) {
                point["basis"] = "found".into();
                if *kind == "others" { (point["part"], point["against"]) = ("instead".into(), true.into()) }
            }
        }
        if !p["mark"].is_null() { point["mark"] = p["mark"].clone() }
        if p["against"] == true { point["against"] = true.into() }
        Some(point)
    }).collect();
    json!({ "points": points, "next": three(&raw["next"]) })
}

/// The numbers of a sum, line by line, then those of what is paid once before it begins, and of how many there are.
pub fn each(sum: &Value) -> impl Iterator<Item = &Value> {
    list(&sum["lines"]).iter().flat_map(|row| list(&row["of"])).chain(list(&sum["once"])).chain(list(&sum["people"]))
}
pub fn each_mut(sum: &mut Value) -> impl Iterator<Item = &mut Value> {
    let mut all = vec![];
    for (key, part) in sum.as_object_mut().into_iter().flatten() {
        let part = part.as_array_mut().into_iter().flatten();
        if key == "lines" { all.extend(part.filter_map(|row| row["of"].as_array_mut()).flatten()) } else { all.extend(part) }
    }
    all.into_iter()
}

fn ends(n: &Value) -> Option<(f64, f64)> {
    let (a, b, most) = (n["low"].as_f64()?, n["high"].as_f64()?, if n["percent"] == true { 100.0 } else { 1e12 });
    let (low, high) = (a.min(b), a.max(b));
    (low >= 0.0 && high > 0.0 && high <= most).then_some((low, high))
}

/// A number in digits, as serde_json writes it: the way of Rust's own library would come along for this alone, all 12 KB of it.
fn digits(n: f64) -> String {
    json!(n).to_string().trim_end_matches(".0").into()
}

/// A number as it is said: 8 to 16 repairs on one Saturday, 25% of them.
pub fn amount(n: &Value) -> String {
    let (low, high) = ends(n).unwrap_or_default();
    format!("{}{}{} {}", digits(low), if low == high { String::new() } else { format!(" to {}", digits(high)) }, if n["percent"] == true { "%" } else { "" }, text(&n["name"])).trim().into()
}

/// One to twelve in letters, as `words` has them and a language each: who writes a small number writes it so. Left out is what means something else too.
const SPELT: &str = "one two three four five six seven eight nine ten eleven twelve
    eins zwei drei vier funf sechs sieben acht neun zehn elf zwolf
    - deux trois quatre cinq six sept huit neuf dix onze douze
    uno dos tres cuatro cinco seis siete ocho nueve diez - doce
    واحد اثنان ثلاثه اربعه خمسه سته سبعه ثمانيه تسعه عشره - -
    واحده اثنين ثلاث اربع خمس ست سبع ثماني تسع عشر - -";

/// Whether some words have a number in them, however they write it: 1.200, 1,200, 1 200 and ١٢٠٠ are the same, and so are 1,200,000 and 1.2 million.
/// But 90 days are not 0.9 of anything. What is written in a way that is not known here is not there.
fn has(quote: &str, n: f64) -> bool {
    if words(quote).split(' ').any(|word| SPELT.split_whitespace().position(|is| is == word).is_some_and(|at| (at % 12 + 1) as f64 == n)) { return true }
    let digit = |c: char| c.to_digit(10).or(('٠'..='٩').position(|d| d == c).or(('۰'..='۹').position(|d| d == c)).map(|d| d as u32)).and_then(|d| char::from_digit(d, 10));
    let quote: String = quote.chars().map(|c| digit(c).unwrap_or(c)).collect();
    re!(r"\d+(?:[.,'’٬٫]\d+|[ \u{a0}\u{2009}\u{202f}]\d{3}\b)*").find_iter(&quote).any(|at| {
        let all: Vec<&str> = at.as_str().split(|c: char| !c.is_ascii_digit()).collect();
        // Three digits behind a sign are thousands, but for those of 0.125.
        let after = all.last().filter(|last| all.len() > 1 && (last.len() != 3 || all[0] == "0")).map_or(0, |last| last.len());
        let is = all.concat().bytes().fold(0.0, |is, d| is * 10.0 + f64::from(d - b'0')) / 10f64.powi(after as i32);
        let word: String = quote[at.end()..].trim_start().chars().take_while(|c| c.is_alphabetic()).collect();
        let times = match word.to_lowercase().as_str() {
            "k" | "thousand" | "tsd" | "tausend" | "mille" | "mil" | "ألف" | "آلاف" => 1e3,
            "m" | "mn" | "mio" | "million" | "millions" | "millionen" | "millones" | "مليون" | "ملايين" => 1e6,
            "b" | "bn" | "mrd" | "billion" | "billions" | "milliarden" | "milliards" | "مليار" => 1e9,
            _ => 1.0,
        };
        n > 0.0 && [is, is * times].iter().any(|is| (is - n).abs() <= n * 1e-9)
    })
}

/// What a page says of a number, and which page that is.
const PAGE: [&str; 4] = ["url", "date", "quote", "says"];

/// Gives a number what a page shows of it. It is that page's own only when its words have both ends in them. With one of them it is as much as
/// was made of that, and a guess like the other end. With none it stays as it was, as one does that the person set. The page stands beside it
/// in any case.
pub fn show(n: &mut Value, f: &Value) {
    for key in &PAGE[..3] { if !f[key].is_null() { n[key] = f[key].clone() } }
    n["says"] = f["text"].clone();
    let Some((low, high)) = ends(if f["low"].is_null() { n } else { f }) else { return };
    let there = |end| f["unknown"] != true && n["own"] != true && has(text(&f["quote"]), end);
    let (is, was) = (there(low), there(high));
    if is || was { (n["low"], n["high"]) = (json!(low), json!(high)) }
    if is && was { n["basis"] = "found".into() }
}

/// The idea as a sum: lines of numbers that are multiplied, which come in or go out, what is paid once before that, which is added up, and how
/// many there are whom it is for, each a part of the one before. What it comes to nobody says here: the page works it out.
/// A number is said when the words it gives are the person's and have it in them, and found as `show` has it. One that is known already gives way
/// to none that is known less, and what a page said of it stays beside it. What they set stays, unless they said another one since. An error
/// where there is nothing to count, more than one can look over, or what they set is left out.
pub fn count(raw: &Value, v: &Value, found: Option<&Value>, had: Option<&Value>) -> Result<Value, String> {
    let is = |a: &Value, b: &Value| words(text(a)) == words(text(b));
    let sure = |n: &Value| ["guess", "found", "said"].iter().position(|basis| n["basis"] == *basis);
    let said: Vec<&Value> = list(&v["words"]).iter().filter(|w| w["by"].is_null()).collect();
    let theirs: Vec<String> = said.iter().map(|w| format!(" {} ", words(&format!("{} {}", text(&w["said"]), if w["counted"] == true { text(&w["asked"]) } else { "" })))).collect();
    let finds: Vec<&Value> = found.into_iter().flat_map(finds).map(|(_, f)| f).collect();
    let number = |n: &Value| -> Option<Value> {
        let ((low, high), name, quote) = (ends(n)?, flat(text(&n["name"])), flat(text(&n["quote"])));
        let mut one = json!({ "low": low, "high": high, "name": name, "basis": "guess", "how": text(&n["how"]) });
        if n["percent"] == true { one["percent"] = true.into() }
        let was = had.into_iter().flat_map(each).find(|was| is(&was["name"], &n["name"]));
        let (own, set) = (was.filter(|was| was["own"] == true), said.iter().rposition(|w| w["counted"] == true && is(&w["asked"], &n["name"])));
        let says = theirs.iter().rposition(|says| !words(&quote).is_empty() && says.contains(&format!(" {} ", words(&quote))));
        if says > set && (own.is_none() || set.is_some()) && has(&quote, low) && has(&quote, high) {
            (one["basis"], one["quote"]) = ("said".into(), quote.into());
        } else if let Some(own) = own {
            one = own.clone();
        } else if let Some(f) = nth(&n["find"]).and_then(|n| finds.get(n)) { show(&mut one, f) }
        if let Some(was) = was {
            if sure(was) > sure(&one) { one = was.clone() }
            else if one["basis"] == "guess" && one["url"].is_null() { for key in PAGE { if !was[key].is_null() { one[key] = was[key].clone() } } }
        }
        (!name.is_empty()).then_some(one)
    };
    let sum = || {
        // The same name is the same number, wherever it stands: the one that is known, where one of them is.
        let mut all: Vec<Value> = vec![];
        for n in list(&raw["lines"]).iter().flat_map(|row| list(&row["of"])) {
            let one = number(n)?;
            match all.iter_mut().find(|had| is(&had["name"], &one["name"])) { None => all.push(one), Some(had) => if sure(&one) > sure(had) { *had = one } }
        }
        let lines: Vec<Value> = list(&raw["lines"]).iter().map(|row| {
            let (name, of) = (text(&row["name"]), list(&row["of"]).iter().filter_map(|n| all.iter().find(|one| is(&one["name"], &n["name"]))).collect::<Vec<_>>());
            if name.is_empty() || !(1..=5).contains(&of.len()) || (1..of.len()).any(|n| of[..n].contains(&of[n])) { return None }
            let mut line = json!({ "name": name, "of": of });
            if row["out"] == true { line["out"] = true.into() }
            Some(line)
        }).collect::<Option<_>>()?;
        let title = text(&raw["title"]);
        if title.is_empty() || lines.len() > 4 || lines.iter().all(|row| row["out"] == true) { return None }
        let mut once: Vec<Value> = vec![];
        for one in list(&raw["once"]).iter().filter(|n| n["percent"] != true).filter_map(number) { if (once.len() < 5 || one["own"] == true) && !all.iter().chain(&once).any(|had| is(&had["name"], &one["name"])) { once.push(one) } }
        let mut people: Vec<Value> = list(&raw["people"]).iter().filter(|n| n["percent"] != true).filter_map(|n| all.iter().find(|had| is(&had["name"], &n["name"])).cloned().or_else(|| number(n))).collect();
        let off = people.windows(2).any(|two| two[1]["high"].as_f64() > two[0]["high"].as_f64());
        if people.len() != 3 || off && people.iter().all(|n| n["own"] != true) { people.clear() }
        Some(json!({ "title": title, "unit": text(&raw["unit"]), "at": now(), "v": v["id"], "lines": lines, "once": once, "money": text(&raw["money"]), "people": people }))
    };
    let sum = sum().ok_or("There was nothing to count")?;
    match each(&v["numbers"]).find(|set| set["own"] == true && !each(&sum).any(|n| is(&n["name"], &set["name"]))) {
        Some(set) => Err(format!("It left out what you set: {}", amount(set))),
        None => Ok(sum),
    }
}

/// The person says how much a number is, wherever it stands in the sum, and those are words of theirs from then on. Where both ends are the
/// same they know it, else it is a guess still, and their own.
pub fn say(v: &mut Value, mut sum: Value, name: &str, low: &Value, high: &Value) -> Result<(), String> {
    let mut there = false;
    for n in each_mut(&mut sum).filter(|n| n["name"] == name) {
        let was = ends(n);
        (n["low"], n["high"]) = (low.clone(), high.clone());
        let (low, high) = ends(n).ok_or("That number does not fit")?;
        // As much as before says nothing new, and it keeps its page. But one number that was a guess is known now.
        if was == Some((low, high)) && (low != high || n["basis"] != "guess") { return Ok(()) }
        (n["low"], n["high"], n["basis"]) = (json!(low), json!(high), if low == high { "said" } else { "guess" }.into());
        // Their words said another one. What a page says stays beside it.
        if let Some(n) = n.as_object_mut().filter(|n| !n.contains_key("url")) { n.shift_remove("quote"); }
        n["own"] = true.into();
        there = true;
    }
    if !there { return Err("That number changed meanwhile".into()) }
    if let Some(all) = v["words"].as_array_mut() { all.retain(|w| w["counted"] != true || w["asked"] != name) }
    push(&mut v["words"], json!({ "asked": name, "said": amount(&json!({ "low": low, "high": high })), "counted": true }));
    v["numbers"] = sum;
    Ok(())
}

/// What a brief says, in this order: the smallest first version, what the person put into that one too, what is not in it, and how one sees that
/// it works. What each is called is what they are asked where they say so themselves, in ui/idea.ts too.
const BRIEF: [(&str, &str); 4] = [("first", "The first version"), ("in", "In it too"), ("not", "Not in it"), ("works", "It works when")];
fn place(line: &Value) -> usize {
    BRIEF.iter().position(|(of, _)| line["of"] == *of).unwrap_or(BRIEF.len())
}
pub fn asked(line: &Value) -> &'static str {
    BRIEF.get(place(line)).map_or("", |(_, name)| name)
}

/// The brief for whoever builds it. All that Claude writes in it is a guess, and what the person said of the one before stays as it is.
pub fn briefed(raw: &Value, had: &[Value]) -> Result<Value, String> {
    let mut all: Vec<Value> = had.iter().filter(|line| line["basis"] == "said").cloned().collect();
    for (of, most) in [("first", 1), ("not", 4), ("works", 1)] {
        for says in [text(&raw[of])].into_iter().chain(list(&raw[of]).iter().map(text)).map(flat) {
            let twice = all.iter().any(|line| words(text(&line["text"])) == words(&says));
            if !says.is_empty() && !twice && all.iter().filter(|line| line["of"] == of).count() < most { all.push(json!({ "of": of, "text": says, "basis": "guess" })) }
        }
    }
    all.sort_by_key(place);
    if ["first", "works"].iter().all(|of| all.iter().any(|line| line["of"] == *of)) { Ok(all.into()) } else { Err("There was nothing to build".into()) }
}

/// The person says that a line of the brief is right, or a guess after all, or how it should be, or puts it into the first version or out of
/// it: all but the second makes it a word of theirs. What they wrote themselves is no guess any more.
pub fn rule(v: &mut Value, mut all: Vec<Value>, was: &str, body: &Value) -> Result<(), String> {
    let at = all.iter().position(|line| line["text"] == was).ok_or("That line changed meanwhile")?;
    let (says, of) = (flat(text(&body["said"])), text(&body["of"]));
    if all.iter().any(|line| line["text"] == says && says != was) { return Err("That stands there already".into()) }
    let line = &mut all[at];
    if let Some(words) = v["words"].as_array_mut() { words.retain(|w| w["asked"] != asked(line) || w["said"] != was) }
    if !says.is_empty() { (line["text"], line["own"]) = (says.into(), true.into()) }
    if ["in", "not"].contains(&of) && ["in", "not"].contains(&text(&line["of"])) { line["of"] = of.into() }
    line["basis"] = if body["on"] == false && line["own"] != true { "guess" } else { "said" }.into();
    if line["basis"] == "said" { push(&mut v["words"], json!({ "asked": asked(line), "said": line["text"] })) }
    all.sort_by_key(place);
    (v["brief"], v["ruled"]) = (all.into(), true.into());
    Ok(())
}

/// A line of what is hard to copy, which a night guessed: the next one may take it back, as long as nobody said anything about it.
pub fn lack(says: &str) -> Value {
    json!({ "part": "hard", "text": says, "basis": "guess", "night": true })
}

/// What somebody with an AI has of it after one night (think::copy), and what they lack: each of those is a guess of what is hard to copy, for the
/// person to say whether it is right. Those of an earlier night give way to them.
pub fn copied(v: &mut Value, raw: &Value) -> Result<Value, String> {
    let (prompt, morning) = (text(&raw["prompt"]), three(&raw["morning"]));
    let all = v.pointer_mut("/sheet/points").and_then(Value::as_array_mut).filter(|_| !prompt.is_empty() && !morning.is_empty()).ok_or("There was nothing to copy")?;
    let is = |p: &Value, line: &Value| p["part"] == "hard" && words(text(&p["text"])) == words(text(&line["text"]));
    let mut lacks: Vec<Value> = vec![];
    for line in list(&raw["lacks"]) {
        if text(&line["text"]).is_empty() || lacks.len() > 1 { continue }
        let at = all.iter().position(|p| is(p, line)).unwrap_or(all.len());
        if at == all.len() { all.push(lack(text(&line["text"]))) }
        // The page finds it by its words, which are those that stand there.
        let says = &all[at]["text"];
        if lacks.iter().all(|had| had["text"] != *says) { lacks.push(json!({ "text": says, "takes": text(&line["takes"]), "first": text(&line["first"]) })) }
    }
    all.retain(|p| p["night"] != true || p["part"] != "hard" || p["basis"] != "guess" || lacks.iter().any(|line| line["text"] == p["text"]));
    Ok(json!({ "at": now(), "prompt": prompt, "morning": morning, "lacks": lacks }))
}

/// What is new about it (think::lately) are lines of it from then on. Nothing goes for them, and a page that stands there already is not there
/// twice: what was a guess is what was found, once it can be read.
pub fn dated(v: &mut Value, signs: &Value) -> Result<(), String> {
    let all = v.pointer_mut("/sheet/points").and_then(Value::as_array_mut).ok_or("Nobody read it yet")?;
    let had = all.len();
    for sign in list(signs) {
        let at = all[..had].iter().position(|p| p["url"] == sign["url"]).unwrap_or(all.len());
        if at == all.len() { all.push(sign.clone()) } else if all[at]["basis"] == "guess" && sign["basis"] == "found" { all[at] = sign.clone() }
        (all[at]["now"], all[at]["date"]) = (true.into(), sign["date"].clone());
    }
    Ok(())
}

/// What the news does not touch stays as it was, word for word and with its source: a model says only what is new, what that takes the place
/// of, and what is gone. `spoke`: whether the news is all something the person said, and `own`: their words that count as that. What they said
/// before gives way to those and to nothing else: what was found, or what someone else says, stands beside it.
pub fn rework(before: &[Value], raw: &Value, said: &[Value], own: &[Value], found: Option<&Value>, spoke: bool) -> Value {
    let nth = |n: &Value| nth(n).filter(|n| *n < before.len());
    let is_said = |x: &Option<Value>| x.as_ref().is_some_and(|x| x["basis"] == "said");
    let mut all: Vec<Option<Value>> = before.iter().cloned().map(Some).collect();
    for n in list(&raw["gone"]).iter().filter_map(nth) { if spoke || !is_said(&all[n]) { all[n] = None } }
    for p in list(&raw["points"]) {
        let Some(point) = settle(&json!({ "points": [p] }), said, found)["points"].get_mut(0).map(Value::take) else { continue };
        let theirs = settle(&json!({ "points": [p] }), own, None)["points"][0]["basis"] == "said";
        let stays = |x: &Option<Value>| is_said(x) && !theirs;
        let named = nth(&p["replaces"]).filter(|n| !stays(&all[*n]));
        let again = |x: &Option<Value>| x.as_ref().is_some_and(|x| x["part"] == point["part"] && words(text(&x["text"])) == words(text(&point["text"])));
        match named.or_else(|| all.iter().position(again)) {
            None => all.push(Some(point)),
            // One that is only said again is no less known.
            Some(at) if named.is_some() || point["basis"] != "guess" && !stays(&all[at]) => all[at] = Some(point),
            Some(_) => {}
        }
    }
    json!({ "points": all.into_iter().flatten().collect::<Vec<_>>(), "next": settle(raw, said, None)["next"] })
}

/// Lets a point keep the words of the idea that say it, for the page to light up: as they stand in `whole`, and only while they do.
pub fn mark(mut sheet: Value, whole: &str) -> Value {
    let all: Vec<_> = re!(r"\S+").find_iter(whole).map(|at| (at.range(), words(at.as_str()))).filter(|(_, word)| !word.is_empty()).collect();
    for p in sheet["points"].as_array_mut().into_iter().flatten().filter_map(Value::as_object_mut) {
        let Some(mark) = p.shift_remove("mark").map(|mark| words(text(&mark))) else { continue };
        let mut runs = (1..=mark.split(' ').count()).flat_map(|n| all.windows(n));
        let Some(run) = runs.find(|run| run.iter().map(|(_, word)| word.as_str()).collect::<Vec<_>>().join(" ") == mark) else { continue };
        p.insert("mark".into(), whole[run[0].0.start..run[run.len() - 1].0.end].trim_matches(|c: char| !c.is_alphanumeric()).into());
    }
    sheet
}

/// What holds for the lines of any idea, whichever noguess wrote it. An earlier one called a line found by its link alone: nobody looked on that
/// page, so it is a guess, and keeps the link. And a line that is a find which speaks against the idea does so too. Nor did it say of a question
/// that it was answered, which what they said or put off does.
pub fn hold(idea: &mut Value) {
    let all = |of: &str| -> Vec<Value> { list(&idea["versions"]).iter().flat_map(|v| list(v.pointer(of).unwrap_or(&Value::Null))).cloned().collect() };
    let (against, mut done) = (all("/research/against"), all("/words"));
    done.extend_from_slice(list(&idea["open"]));
    for q in idea.get_mut("versions").and_then(Value::as_array_mut).into_iter().flatten().filter_map(|v| v.get_mut("questions")?.as_array_mut()).flatten() {
        if done.iter().any(|x| x["asked"] == q["q"] || x["q"] == q["q"]) { q["done"] = true.into() }
    }
    let points = idea.get_mut("versions").and_then(Value::as_array_mut).into_iter().flatten().filter_map(|v| v.pointer_mut("/sheet/points")?.as_array_mut()).flatten();
    for p in points.filter(|p| p["basis"] == "found") {
        if text(&p["quote"]).is_empty() { p["basis"] = "guess".into() }
        else if against.iter().any(|f| f["url"] == p["url"] && f["quote"] == p["quote"]) { p["against"] = true.into() }
    }
}

/// Adds a version that grew out of `parent`, and goes to it. `made` is its title, change, text, words and sheet.
pub fn grow(idea: &mut Value, parent: i64, made: Value, name: &str) -> Result<(), String> {
    version(idea, parent)?;
    let id = list(&idea["versions"]).iter().filter_map(|v| v["id"].as_i64()).max().unwrap_or(0) + 1;
    let mut v = json!({ "id": id, "parent": parent, "at": now() });
    if let (Some(v), Value::Object(made)) = (v.as_object_mut(), made) { v.extend(made) }
    push(&mut idea["versions"], v);
    idea["current"] = id.into();
    if !name.is_empty() { idea["name"] = name.into() }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn found() -> Value {
        json!({ "at": "", "others": [{ "name": "A", "text": "Practice for a first date", "url": "https://a.example/", "quote": "practise a first date", "date": "2020-02-16" }],
            "support": [{ "text": "Many are nervous", "url": "https://b.example/" }], "against": [], "gap": "", "answers": [] })
    }
    fn one(mut point: Value, said: &str, found: &Value) -> Value {
        point["part"] = "who".into();
        settle(&json!({ "points": [point] }), &[json!({ "said": said })], Some(found))["points"].get_mut(0).map(Value::take).unwrap_or_default()
    }
    fn basis(quote: Value, said: &str) -> Value {
        one(json!({ "text": "x", "quote": quote }), said, &found())["basis"].take()
    }

    #[test]
    fn a_point_is_said_only_when_the_quote_is_in_the_persons_own_words() {
        let said = "Students at my university lose their notes";
        assert_eq!(basis("students at MY university".into(), said), "said");
        assert_eq!(basis("teachers at my school".into(), said), "guess");
        assert_eq!(basis("tudents at".into(), said), "guess", "half a word is no quote");
        assert_eq!(basis(Value::Null, said), "guess");
        assert_eq!(basis("الطلاب في الجامعة".into(), "عايز أساعد الطلاب في الجامعة."), "said");
        assert_eq!(basis("أساعد الطُّلاب".into(), "عايز اساعد الطلاب"), "said", "put right, it is still theirs");
        assert_eq!([basis("Me".into(), "me."), basis("لا".into(), "لا")], ["said", "said"], "a whole answer is theirs, however short");
        assert_eq!([basis("no".into(), "there is no list"), basis(".".into(), "")], ["guess", "guess"], "so few letters are in anything");
    }

    #[test]
    fn the_quote_says_what_a_point_is_and_not_what_claude_calls_it() {
        let said = "on the voice it's the same thing, like you're talking freely";
        let point = |basis: &str, quote: &str| one(json!({ "text": "Talking by voice feels like speaking freely.", "basis": basis, "quote": quote }), said, &found());
        assert_eq!(point("guess", "like you're  talking freely"), json!({ "part": "who", "text": "Talking by voice feels like speaking freely.", "basis": "said", "quote": "like you're talking freely" }), "it is there to compare with");
        assert_eq!(point("said", "everybody talks freely"), json!({ "part": "who", "text": "Talking by voice feels like speaking freely.", "basis": "guess" }));
        assert_eq!(point("found", "")["basis"], "guess");
    }

    #[test]
    fn what_people_did_before_their_eyes_is_only_what_they_say_themselves() {
        let of = |quote: &str, more: Value| { let said = [json!({ "said": "9 of 12 paid me 10 euros" }), json!({ "said": "two came back", "by": "Lena" })]; settle(&json!({ "points": [{ "part": "why", "text": "x", "quote": quote, "seen": more }] }), &said, None)["points"][0]["from"].take() };
        assert_eq!((of("9 of 12 paid", true.into()), of("9 of 12 paid", Value::Null)), ("seen".into(), Value::Null));
        assert_eq!((of("two came back", true.into()), of("all of them paid", true.into())), (Value::Null, Value::Null), "someone else saw it, or nobody said so");
    }

    #[test]
    fn a_point_is_found_only_when_its_page_says_it() {
        let is = |point: Value| one(point, "", &found());
        assert_eq!(is(json!({ "find": 1 })), json!({ "part": "instead", "text": "A: Practice for a first date", "basis": "found", "url": "https://a.example/", "quote": "practise a first date", "date": "2020-02-16", "against": true }), "in the words of the find, and what does it already is what they use today");
        assert_eq!(is(json!({ "find": "1", "text": "Everybody practises a first date" }))["text"], "A: Practice for a first date", "and in no others");
        assert_eq!(is(json!({ "find": 2, "basis": "found" })), json!({ "part": "who", "text": "Many are nervous", "basis": "guess", "url": "https://b.example/" }), "nobody saw it on that page");
        // What Claude makes of a page is not what the page says, and the page is there to compare with.
        let made = is(json!({ "after": 1, "basis": "found", "text": "Families and scholars must accept it" }));
        assert_eq!((&made["basis"], &made["url"], &made["quote"]), (&json!("guess"), &json!("https://a.example/"), &json!("practise a first date")));
        for none in [json!(0), json!(3), json!("x"), Value::Null] { assert_eq!(is(json!({ "find": none, "after": 1 })), Value::Null, "there is no such find") }
        assert_eq!(is(json!({ "text": "x", "basis": "found", "url": "https://a.example/" })), json!({ "part": "who", "text": "x", "basis": "guess" }), "a link alone shows nothing");
    }

    #[test]
    fn what_only_says_that_something_is_not_known_is_a_guess_on_any_page() {
        let of = |says: &str, more: Value| { let mut f = json!({ "text": says, "url": "https://a.example/", "quote": "as it stands there" }); if more == true { f["unknown"] = more } one(json!({ "find": 1 }), "", &json!({ "against": [f] }))["basis"].take() };
        for says in ["Free users must be able to use your MCP link by voice, which is unconfirmed.", "Lie detection must work, but no proven open source voice model was found.", "It is not known whether they pay.", "They couldn't find one like it.", "Its price was not found", "Whether it works is unclear."] {
            assert_eq!(of(says, Value::Null), "guess", "{says}");
        }
        for says in ["A test with 100 recordings was right half of the time.", "Unknown Pleasures sells 40 a month... no, 50.", "They know each other. No fee."] { assert_eq!(of(says, Value::Null), if says.starts_with("Unknown") { "guess" } else { "found" }, "{says}") }
        assert_eq!(of("لم يعثر أحد على نموذج يعمل", true.into()), "guess", "in another language it is Claude who says so");
    }

    #[test]
    fn a_number_is_in_some_words_however_they_write_it() {
        for (quote, n) in [("on 4 Saturdays", 4.0), ("4", 4.0), ("it costs 1.200 euros", 1200.0), ("EGP 1,200", 1200.0), ("بسعر ١٢٠٠ جنيه", 1200.0), ("۱۲ روز", 12.0), ("12.5%", 12.5), ("1.2 million people", 1_200_000.0), ("30k a year", 30000.0), ("٣ آلاف جنيه", 3000.0), ("5 m wide", 5.0), ("1.234.567,5 €", 1_234_567.5), ("0.125 l", 0.125), ("CHF 1’200", 1200.0), ("half to 3/4", 4.0), ("1 200 zł", 1200.0), ("three to five", 3.0), ("Zwölf von ihnen", 12.0), ("ثلاثة أيام", 3.0), ("deux ou trois", 3.0), ("de 10\u{202f}000 à 15 000,50 €", 10_000.0), ("de 10\u{202f}000 à 15 000,50 €", 15_000.5), ("4 to 7 a day", 4.0)] { assert!(has(quote, n), "{quote}") }
        for (quote, n) in [("14 Saturdays", 4.0), ("in 2024", 4.0), ("three to five", 4.0), ("once a week", 11.0), ("un étudiant", 1.0), ("", 1.0), ("0", 0.0), ("the last 90 days", 0.9), ("90 days", 900.0), ("30 euros an hour", 3.0), ("1,200", 1.2), ("12.5%", 125.0), ("3 people", 3000.0), ("1 200 zł", 200.0), ("1 200 zł", 1.0)] { assert!(!has(quote, n), "{quote} {n}") }
    }

    #[test]
    fn a_number_is_a_pages_own_only_where_both_its_ends_are_there() {
        let of = |quote: &str, low: f64, high: f64, unknown: bool| {
            let mut n = json!({ "low": 15.0, "high": 40.0, "basis": "guess" });
            show(&mut n, &json!({ "url": "https://a.example/", "quote": quote, "text": "t", "low": low, "high": high, "unknown": unknown }));
            assert_eq!((&n["url"], &n["says"]), (&json!("https://a.example/"), &json!("t")), "the page stands beside it in any case");
            (n["low"].as_f64().unwrap(), n["high"].as_f64().unwrap(), text(&n["basis"]).to_string())
        };
        assert_eq!(of("one does 4 to 7 cars a day", 4.0, 7.0, false), (4.0, 7.0, "found".into()));
        assert_eq!(of("63% could imagine it", 20.0, 63.0, false), (20.0, 63.0, "guess".into()), "the other end is nobody's but the model's");
        assert_eq!(of("many of them do", 20.0, 30.0, false), (15.0, 40.0, "guess".into()));
        assert_eq!(of("nobody knows whether it is 4 to 7", 4.0, 7.0, true), (15.0, 40.0, "guess".into()));
    }

    #[test]
    fn a_number_is_known_only_where_their_words_have_it() {
        let v = json!({ "words": [{ "said": "the two of us with a van help students every saturday, 30 euro an hour" }, { "said": "I pay 7 a month", "by": "Lena" }] });
        let of = |n: f64, quote: &str| count(&json!({ "title": "A month", "lines": [{ "name": "In", "of": [{ "low": n, "high": n, "name": "x", "quote": quote }] }] }), &v, None, None).unwrap()["lines"][0]["of"][0]["basis"].take();
        assert_eq!([of(2.0, "two of us"), of(30.0, "30 euro an hour")], ["said", "said"]);
        for (n, quote) in [(9.0, "students"), (4.0, "every saturday"), (1200.0, "with a van"), (3.0, "30 euro an hour"), (2.0, "three of us"), (7.0, "I pay 7 a month"), (2.0, "")] { assert_eq!(of(n, quote), "guess", "{quote}") }
    }

    #[test]
    fn one_name_is_one_number_and_what_they_set_stays_unless_they_said_another_since() {
        let n = |low: f64, high: f64, name: &str, quote: &str| json!({ "low": low, "high": high, "name": name, "quote": quote, "how": "Ask" });
        let sum = |lines: &[&[Value]]| json!({ "title": "A month", "lines": lines.iter().map(|of| json!({ "name": "In", "of": of })).collect::<Vec<_>>() });
        let ends = |sum: &Value| each(sum).map(|n| format!("{} {}", amount(n), text(&n["basis"]))).collect::<Vec<_>>();
        let (nothing, said) = (json!({}), json!({ "words": [{ "said": "3 euros each" }] }));
        let two = count(&sum(&[&[n(10.0, 30.0, "repairs", "")], &[n(5.0, 8.0, "Repairs", ""), n(3.0, 3.0, "euros each", "3 euros")], &[n(9.0, 9.0, "euros each", "")]]), &said, None, None).unwrap();
        assert_eq!(ends(&two), ["10 to 30 repairs guess", "10 to 30 repairs guess", "3 euros each said", "3 euros each said"]);
        assert_eq!(count(&sum(&[&[n(1.0, 2.0, "repairs", ""), n(5.0, 8.0, "repairs", "")]]), &nothing, None, None).unwrap_err(), "There was nothing to count", "it is not multiplied with itself");

        // They set one, and what they had said before is older than that. So is what any page says.
        let mut v = said.clone();
        say(&mut v, two, "euros each", &json!(8), &json!(8)).unwrap();
        let had = v["numbers"].clone();
        let page = json!({ "answers": [{ "text": "5 euros", "url": "https://a.example/", "quote": "5 euros each", "low": 5, "high": 5 }] });
        let again = |v: &Value, quote: &str, low: f64| count(&sum(&[&[json!({ "low": low, "high": low, "name": "euros each", "quote": quote, "find": 1 })]]), v, Some(&page), Some(&had)).map(|sum| ends(&sum)[0].clone());
        for quote in ["3 euros", "each", "8 euros each", ""] { assert_eq!(again(&v, quote, if quote == "3 euros" { 3.0 } else { 5.0 }).unwrap(), "8 euros each said", "{quote}") }
        // In the next version they say another one, or nothing of it.
        let mut next = json!({ "words": v["words"] });
        assert_eq!(again(&next, "3 euros", 3.0).unwrap(), "8 euros each said");
        push(&mut next["words"], json!({ "said": "I raise it to 12 euros" }));
        assert_eq!(again(&next, "12 euros", 12.0).unwrap(), "12 euros each said");
        // Set in the version before once this one was there.
        assert_eq!(again(&said, "3 euros", 3.0).unwrap(), "8 euros each said");
        // In the same one a sum without it does not take its place.
        assert_eq!(count(&sum(&[&[n(1.0, 2.0, "euros for one", "")]]), &v, None, Some(&had)).unwrap_err(), "It left out what you set: 8 euros each");
        assert!(count(&sum(&[&[n(1.0, 2.0, "euros for one", "")]]), &next, None, Some(&had)).is_ok());
    }

    #[test]
    fn what_is_paid_once_and_how_many_there_are_go_by_the_same_rules() {
        let n = |low: u64, high: u64, name: &str, quote: &str| json!({ "low": low, "high": high, "name": name, "quote": quote, "how": "Ask" });
        let sum = |once: Value, people: Value| json!({ "title": "A month", "lines": [{ "name": "In", "of": [n(4, 9, "repairs", "")] }], "once": once, "money": "€", "people": people });
        let made = |once: Value, people: Value| count(&sum(once, people), &json!({ "words": [{ "said": "the van needs 300 euros of tyres" }] }), None, None).unwrap();
        let names = |of: &Value| list(of).iter().map(|n| format!("{} {}", amount(n), text(&n["basis"]))).collect::<Vec<_>>();
        let mut share = n(10, 20, "of the rest", "");
        share["percent"] = true.into();
        let three = json!([n(9000, 20000, "people in flats", ""), n(4000, 4000, "of them near here", ""), n(50, 200, "after a year", "")]);
        let all = made(json!([n(300, 300, "euros for tyres", "300 euros of tyres"), n(5, 9, "Repairs", ""), n(1, 2, "euros for TYRES", ""), share, n(0, 0, "for nothing", ""), n(80, 120, "euros for tools", "")]), three.clone());
        assert_eq!(names(&all["once"]), ["300 euros for tyres said", "80 to 120 euros for tools guess"], "each thing once, and none of the lines again");
        assert_eq!((names(&all["people"]), &all["money"]), (vec!["9000 to 20000 people in flats guess".into(), "4000 of them near here guess".into(), "50 to 200 after a year guess".into()], &json!("€")));
        for (what, people) in [("two of them", json!([three[0], three[1]])), ("more within reach than there are", json!([three[1], three[0], three[2]])), ("one that is no number", json!([three[0], three[1], json!({ "name": "x" })]))] { assert_eq!(made(json!([]), people)["people"], json!([]), "{what}") }
        // What they set stays there however many there are, and where the next one is more than that.
        let own = |low: u64, name: &str| json!({ "low": low, "high": low, "name": name, "basis": "said", "how": "", "own": true });
        let set = json!({ "words": [], "numbers": { "lines": [], "once": [own(7, "euros for a sign")], "people": [own(500, "people in flats")] } });
        let six = json!([n(1, 2, "a", ""), n(1, 2, "b", ""), n(1, 2, "c", ""), n(1, 2, "d", ""), n(1, 2, "e", ""), n(1, 2, "euros for a sign", ""), n(1, 2, "f", "")]);
        let kept = count(&sum(six, three.clone()), &set, None, Some(&set["numbers"])).unwrap();
        assert_eq!((names(&kept["once"]).len(), names(&kept["once"])[5].as_str(), names(&kept["people"])[0].as_str()), (6, "7 euros for a sign said", "500 people in flats said"));
        // They set one there as anywhere, and a sum counted anew keeps it.
        let mut v = json!({ "words": [] });
        say(&mut v, all, "euros for tools", &json!(200), &json!(200)).unwrap();
        let again = |once: Value| count(&sum(once, three.clone()), &v, None, Some(&v["numbers"])).map(|sum| names(&sum["once"]));
        assert_eq!(again(json!([n(1, 9, "euros for tools", "")])).unwrap(), ["200 euros for tools said"]);
        assert_eq!(again(json!([])).unwrap_err(), "It left out what you set: 200 euros for tools");
    }

    #[test]
    fn a_brief_is_a_guess_until_the_person_says_it_is_right_and_what_they_said_of_it_stays() {
        let raw = json!({ "first": "One person lends one drill ", "not": ["A map", "Payments", " ", "a  map!", "Ratings", "Chat", "Insurance"], "works": "5 of 10 flats lend something in 4 weeks" });
        let of = |all: &Value| list(all).iter().map(|it| format!("{} {} {}", text(&it["of"]), text(&it["text"]), text(&it["basis"]))).collect::<Vec<_>>();
        let mut v = json!({ "words": [{ "said": "lend tools" }], "brief": briefed(&raw, &[]).unwrap() });
        assert_eq!(of(&v["brief"]), ["first One person lends one drill guess", "not A map guess", "not Payments guess", "not Ratings guess", "not Chat guess", "works 5 of 10 flats lend something in 4 weeks guess"]);
        for nothing in [Value::Null, json!({ "first": "x" }), json!({ "works": "x", "not": ["y"] })] { assert_eq!(briefed(&nothing, &[]).unwrap_err(), "There was nothing to build") }
        let mut now = |was: &str, body: Value| { let all = list(&v["brief"]).to_vec(); rule(&mut v, all, was, &body).map(|()| (of(&v["brief"]), v["words"].clone())) };
        // Right, and a guess after all.
        assert_eq!(now("Payments", json!({})).unwrap().1, json!([{ "said": "lend tools" }, { "asked": "Not in it", "said": "Payments" }]));
        assert_eq!(now("Payments", json!({ "on": false })).unwrap().1, json!([{ "said": "lend tools" }]));
        // In their own words, into the first version and out of it again: what they said before of that line is said no more.
        assert_eq!(now("One person lends one drill", json!({ "said": " One  drill for one house " })).unwrap().0[0], "first One drill for one house said");
        let (is, words) = now("Ratings", json!({ "of": "in" })).unwrap();
        assert_eq!((&is[1], &words[2]), (&"in Ratings said".into(), &json!({ "asked": "In it too", "said": "Ratings" })));
        let (is, words) = now("Ratings", json!({ "of": "not" })).unwrap();
        assert_eq!((&is[1], list(&words).len(), &words[2]), (&"not Ratings said".into(), 3, &json!({ "asked": "Not in it", "said": "Ratings" })));
        assert_eq!(now("One drill for one house", json!({ "of": "not" })).unwrap().0[0], "first One drill for one house said", "there is always a first version");
        let (is, words) = now("One drill for one house", json!({ "on": false })).unwrap();
        assert_eq!((is[0].as_str(), &list(&words).last().unwrap()["said"]), ("first One drill for one house said", &json!("One drill for one house")), "words of their own stay theirs");
        for (was, body, why) in [("Gone", json!({}), "That line changed meanwhile"), ("Chat", json!({ "said": "A map" }), "That stands there already")] { assert_eq!(now(was, body).unwrap_err(), why) }
        // Written again, what they said of it stays, and nothing stands there twice.
        let again = briefed(&json!({ "first": "Another one", "not": ["RATINGS", "A shop"], "works": "Ten loans" }), list(&v["brief"])).unwrap();
        assert_eq!(of(&again), ["first One drill for one house said", "not Ratings said", "not A shop guess", "works Ten loans guess"]);
        // A version stands on the brief of the one it grew out of.
        let idea = json!({ "versions": [{ "id": 1, "parent": null, "brief": again }, { "id": 2, "parent": 1, "brief": [] }] });
        assert_eq!((brief(&idea, &idea["versions"][1]).len(), brief(&json!({}), &json!({})).len()), (4, 0));
    }

    #[test]
    fn what_a_copy_lacks_is_a_guess_of_what_is_hard_to_copy_and_a_second_night_takes_the_place_of_the_first() {
        let line = |says: &str| json!({ "text": says, "takes": "a year", "first": "Ask one" });
        let of = |v: &Value| points(v).iter().map(|p| format!("{} {} {}", text(&p["part"]), text(&p["text"]), text(&p["basis"]))).collect::<Vec<_>>();
        let own = json!({ "part": "hard", "text": "We know every caretaker", "basis": "guess", "url": "https://a.example", "mark": "every caretaker" });
        let mut v = json!({ "sheet": { "points": [{ "part": "who", "text": "Neighbours", "basis": "guess" }, own], "next": [] } });
        let raw = json!({ "prompt": " Build me that app", "morning": ["The app", " ", "A name", "A price", "A design", "An advert"], "lacks": [line("we know every  caretaker."), line(""), line("We know every caretaker"), line("Forty flats trust it"), line("A third")] });
        let first = copied(&mut v, &raw).unwrap();
        assert_eq!(of(&v), ["who Neighbours guess", "hard We know every caretaker guess", "hard Forty flats trust it guess"]);
        assert_eq!((&first["prompt"], &first["morning"], list(&first["lacks"]).len(), &first["lacks"][0]["text"]), (&json!("Build me that app"), &json!(["The app", "A name", "A price"]), 2, &json!("We know every caretaker")));
        // One they call right, or no longer do, stays whatever the next night says, and so does one that no night put there, with all it has.
        // What the first one put there goes, unless the second has it too.
        push(&mut v["sheet"]["points"], json!({ "part": "risk", "text": "Moved here", "basis": "guess", "night": true }));
        let night = |v: &mut Value, lacks: Value| copied(v, &json!({ "prompt": "x", "morning": ["All of it"], "lacks": lacks })).unwrap();
        night(&mut v, json!([line("Forty flats trust it."), line("Ten years of repairs")]));
        for right in [true, false] { confirm(&mut v, 2, "Forty flats trust it", right).unwrap() }
        night(&mut v, json!([line("A permit")]));
        assert_eq!((of(&v)[1..].join(", "), &points(&v)[1]), ("hard We know every caretaker guess, hard Forty flats trust it guess, risk Moved here guess, hard A permit guess".into(), &own));
        let last = night(&mut v, json!([]));
        assert_eq!((of(&v).len(), &last["lacks"]), (4, &json!([])), "that they have all of it is an answer too");
        for nothing in [Value::Null, json!({ "prompt": "x" }), json!({ "morning": ["x"] })] { assert_eq!(copied(&mut v, &nothing).unwrap_err(), "There was nothing to copy") }
        assert!(copied(&mut json!({}), &raw).is_err(), "nobody read it yet");
    }

    #[test]
    fn the_score_is_counted_as_the_page_counts_it() {
        for case in list(&crate::helpers::parse(include_str!("../ui/test/score.json")).unwrap()) {
            // Where it only says lines, those of a version whose search found nothing.
            let idea = if case["versions"].is_array() { case.clone() } else { json!({ "versions": [{ "id": 1, "parent": null, "words": [], "sheet": { "points": case["points"] }, "research": {} }] }) };
            assert_eq!(score(&idea, list(&idea["versions"]).last().unwrap()), case["score"], "{}", case["what"]);
        }
    }

    #[test]
    fn a_find_that_speaks_against_the_idea_does_so_as_a_line_of_it() {
        let line = |url: &str, quote: &str, basis: &str| json!({ "part": "risk", "text": "x", "basis": basis, "url": url, "quote": quote });
        let mut idea = json!({ "versions": [{ "id": 1, "research": { "against": [{ "url": "a", "quote": "nobody pays" }], "support": [{ "url": "b", "quote": "many do" }] } },
            { "id": 2, "parent": 1, "sheet": { "points": [line("a", "nobody pays", "found"), line("b", "many do", "found"), line("a", "nobody pays", "guess")] } }] });
        hold(&mut idea);
        assert_eq!(list(&idea["versions"][1]["sheet"]["points"]).iter().map(|p| p["against"] == true).collect::<Vec<_>>(), [true, false, false]);
        let told = |more: Value| { let mut p = json!({ "part": "risk", "text": "Two of ten came", "quote": "two of ten came" }); if more == true { p["against"] = more } settle(&json!({ "points": [p] }), &[json!({ "said": "two of ten came", "tried": true })], None)["points"][0].take() };
        assert_eq!((&told(true.into())["against"], &told(Value::Null)["against"], &told(true.into())["from"]), (&json!(true), &Value::Null, &json!("try")));
    }

    #[test]
    fn a_sum_is_one_that_can_be_worked_out_or_none() {
        let row = |of: Value| json!({ "name": "In", "of": of });
        let one = json!({ "low": 1, "high": 2, "name": "people" });
        let sum = |lines: Value| count(&json!({ "title": "A month", "lines": lines }), &Value::Null, None, None).ok();
        assert!(sum(json!([row(json!([one]))])).is_some());
        for (what, lines) in [("no line", json!([])), ("nothing comes in", json!([{ "name": "Out", "out": true, "of": [one] }])), ("five lines", json!(vec![row(json!([one])); 5])), ("a line with nothing in it", json!([row(json!([]))])),
            ("a number that is none", json!([row(json!([one, { "low": "2", "high": 3, "name": "x" }]))])), ("more than all of them", json!([row(json!([{ "low": 50, "high": 120, "percent": true, "name": "of them" }]))]))] { assert_eq!(sum(lines), None, "{what}") }
    }

    #[test]
    fn what_is_not_a_point_is_left_out() {
        assert_eq!(settle(&json!({ "points": [null, { "part": "score", "text": "9/10" }, { "part": "who", "text": " " }], "next": "x" }), &[], None), json!({ "points": [], "next": [] }));
        assert_eq!(settle(&Value::Null, &[], None), json!({ "points": [], "next": [] }));
    }

    #[test]
    fn what_only_the_map_said_is_not_the_persons_own_words() {
        let said = [json!({ "asked": MAPPED, "said": "Socks vanish\nPets wear them" }), json!({ "said": "cats wear them" }), json!({ "said": "dogs do", "by": "Mia" })];
        let of = |quote: &str| settle(&json!({ "points": [{ "part": "who", "text": "x", "quote": quote }] }), &said, None)["points"][0].take();
        assert_eq!(of("Socks vanish")["from"], "map");
        assert_eq!(of("wear them"), json!({ "part": "who", "text": "x", "basis": "said", "quote": "wear them" }), "said by both is said by the person");
        assert_eq!(of("dogs do")["by"], "Mia");
    }

    #[test]
    fn news_changes_only_the_points_it_is_about() {
        let before = [json!({ "part": "who", "text": "Students", "basis": "said" }), json!({ "part": "why", "text": "It is near", "basis": "found", "url": "https://a.example/", "quote": "near you" }),
            json!({ "part": "instead", "text": "A: Practice for a first date", "basis": "guess" }), json!({ "part": "what", "text": "An app", "basis": "guess" })];
        let now = |raw: Value| { let said = [json!({ "said": "for nurses, not students" })]; rework(&before, &raw, &said, &said, Some(&found()), true)["points"].take() };
        assert_eq!(now(json!({ "points": [] })), json!(before));
        assert_eq!(now(json!({ "points": [{ "replaces": 1, "part": "who", "text": "Nurses", "quote": "for nurses" }, { "replaces": null, "part": "why", "text": "It is cheap", "basis": "said" }], "gone": [3, 99, 0, "x"] })),
            json!([json!({ "part": "who", "text": "Nurses", "basis": "said", "quote": "for nurses" }), before[1], before[3], json!({ "part": "why", "text": "It is cheap", "basis": "guess" })]));
        let again = now(json!({ "points": [{ "part": "who", "text": "students.", "basis": "guess" }, { "part": "risk", "find": 1 }, { "replaces": 4, "part": "nothing", "text": "x" }] }));
        assert_eq!((list(&again).len(), &again[0], &again[2]["basis"], &again[3]), (4, &before[0], &json!("found"), &before[3]), "said again it is no less known, and what is no point takes nobody's place");
        assert_eq!(points(&json!({ "sheet": rework(&[], &json!({ "points": [{ "part": "who", "text": "Nurses", "basis": "guess" }] }), &[], &[], None, true) })).len(), 1);
    }

    #[test]
    fn what_the_person_said_gives_way_to_their_own_words_alone() {
        let own = json!({ "part": "instead", "text": "There may already be a first date simulator, but you find it unrealistic and too Western.", "basis": "said" });
        let before = [own.clone(), json!({ "part": "instead", "text": "They ask a friend", "basis": "guess" })];
        let said = [json!({ "said": "maybe there is already a first date simulator, but it's too western. Now I use a friend" })];
        let now = |raw: Value, spoke: bool| rework(&before, &raw, &said, if spoke { &said } else { &[] }, Some(&found()), spoke)["points"].take();
        let find = json!({ "replaces": 1, "part": "instead", "find": 1 });
        for raw in [json!({ "points": [find] }), json!({ "points": [find], "gone": [1] }), json!({ "points": [{ "replaces": 1, "part": "instead", "text": "A made up line" }], "gone": ["1"] }),
            json!({ "points": [{ "replaces": 1, "part": "instead", "text": "A simulator is there", "quote": "a first date simulator" }] })] {
            let is = now(raw.clone(), false);
            assert_eq!((&is[0], list(&is).len()), (&own, 3), "a search takes nothing of theirs back, the find stands beside it: {raw}");
        }
        assert_eq!(now(json!({ "points": [{ "replaces": 2, "part": "instead", "find": 1 }], "gone": [1] }), false)[1]["basis"], "found", "a guess gives way");
        // What they say now does, and no guess on the way.
        assert_eq!(now(json!({ "points": [{ "replaces": 1, "part": "instead", "text": "They use a friend", "quote": "I use a friend" }] }), true)[0]["text"], "They use a friend");
        assert_eq!(list(&now(json!({ "gone": [1] }), true)).len(), 1);
        assert_eq!(now(json!({ "points": [{ "replaces": 1, "part": "instead", "text": "They may use a friend" }] }), true)[0], own);
        let same = json!({ "part": "instead", "text": "A: Practice for a first date", "basis": "said" });
        assert_eq!(rework(std::slice::from_ref(&same), &json!({ "points": [find] }), &[], &[], Some(&found()), false)["points"], json!([same]), "found too, it is still theirs");
        // An answer that goes along with what was found or what a guest says counts like any other, and only that.
        let all = [&said[..], &[json!({ "asked": "Who with?", "said": "with my sister now" }), json!({ "said": "nobody has friends", "by": "Mia" })]].concat();
        let mixed = |text: &str, quote: &str| rework(&before, &json!({ "points": [{ "replaces": 1, "part": "instead", "text": text, "quote": quote }], "gone": [1] }), &all, &all[1..2], Some(&found()), false)["points"].take();
        assert_eq!(list(&mixed("They ask their sister", "with my sister now")).iter().map(|p| text(&p["text"])).collect::<Vec<_>>(), ["They ask their sister", "They ask a friend"]);
        for (says, quote) in [("Nobody has friends", "nobody has friends"), ("They use a friend", "I use a friend"), ("They may ask", "")] { assert_eq!(mixed(says, quote)[0], own, "{says}") }
    }

    #[test]
    fn a_point_is_marked_with_words_of_the_idea_as_they_stand_there_or_not_at_all() {
        let whole = "Students at my university (all of them) lose their Notes, every year.\n\nعايز أساعد الطُّلاب.";
        let is = |said: Value| mark(settle(&json!({ "points": [{ "part": "who", "text": "x", "mark": said }] }), &[], None), whole)["points"][0]["mark"].take();
        for (said, there) in [("lose their Notes", "lose their Notes"), ("LOSE their  notes every year", "lose their Notes, every year"), ("university all of", "university (all of"), ("students", "Students"), ("اساعد الطلاب", "أساعد الطُّلاب")] {
            assert_eq!(is(said.into()), there);
            assert!(whole.contains(there), "the page finds it as it is");
        }
        for not in [json!("lose all notes"), json!("student"), json!("year lose"), json!(""), json!(" ."), json!(3), Value::Null] { assert_eq!(is(not.clone()), Value::Null, "{not}") }
        assert_eq!(mark(json!({ "points": [{ "text": "x", "mark": "y" }, 3] }), ""), json!({ "points": [{ "text": "x" }, 3] }), "left out, not empty");
    }

    #[test]
    fn a_line_an_earlier_noguess_called_found_is_a_guess_until_its_page_was_read() {
        let mut idea = json!({ "versions": [{ "id": 1 }, { "id": 2, "sheet": { "points": [{ "text": "a", "basis": "found", "url": "https://a.example/" }, { "text": "b", "basis": "said" }, { "text": "c", "basis": "found", "url": "u", "quote": "as it stands there" }] } }, { "sheet": 3 }] });
        hold(&mut idea);
        assert_eq!(idea["versions"][1]["sheet"]["points"][0], json!({ "text": "a", "basis": "guess", "url": "https://a.example/" }));
        assert_eq!((&idea["versions"][1]["sheet"]["points"][1]["basis"], &idea["versions"][1]["sheet"]["points"][2]["basis"]), (&json!("said"), &json!("found")));
        for broken in [json!([]), json!("x"), json!({ "versions": [7, { "sheet": { "points": [3] } }] })] { hold(&mut broken.clone()) }
    }

    #[test]
    fn a_second_search_adds_to_the_first_and_checks_what_nobody_had() {
        let f = |text: &str, url: &str, quote: Option<&str>| { let mut f = json!({ "text": text, "url": url }); if let Some(quote) = quote { f["quote"] = quote.into() } f };
        let before = json!({ "against": [f("old", "a", None), f("kept", "b", Some("q")), f("alone", "c", None)], "answers": [f("written off", "d", None)], "gap": "g" });
        let now = add(Some(&before), json!({ "against": [f("new", "a", Some("q")), f("other words", "b", Some("q")), f("a fatwa against it", "d", Some("q"))], "gap": "" }));
        assert_eq!(list(&now["against"]).iter().map(|f| text(&f["text"])).collect::<Vec<_>>(), ["new", "other words", "a fatwa against it", "kept", "alone"]);
        assert_eq!((list(&now["answers"]).len(), &now["gap"]), (0, &json!("g")));
    }

    #[test]
    fn a_version_grows_out_of_any_earlier_one_and_research_counts_for_what_grew_out_of_its_own() {
        let mut idea = json!({ "name": "Notes", "current": 2, "versions": [{ "id": 1, "parent": null }, { "id": 2, "parent": 1, "research": found() }] });
        grow(&mut idea, 1, json!({ "title": "T" }), "").unwrap();
        grow(&mut idea, 2, json!({ "title": "U" }), "Notes 2").unwrap();
        assert!(grow(&mut idea, 9, json!({}), "").is_err());
        assert_eq!(list(&idea["versions"]).iter().map(|v| (v["id"].as_i64(), v["parent"].as_i64())).collect::<Vec<_>>(), [(Some(1), None), (Some(2), Some(1)), (Some(3), Some(1)), (Some(4), Some(2))]);
        assert_eq!((&idea["current"], &idea["name"]), (&json!(4), &json!("Notes 2")));
        assert_eq!(research(&idea, version(&idea, 4).unwrap()), Some(&found()));
        assert_eq!(research(&idea, version(&idea, 3).unwrap()), None, "a branch beside it");
        let round = json!({ "versions": [{ "id": 1, "parent": 2 }, { "id": 2, "parent": 1 }] });
        assert!(roots(&round, &round["versions"][0]).len() < 5, "a file someone broke ends too");
    }

    #[test]
    fn a_guess_the_person_says_is_right_can_be_taken_back_their_own_words_cannot() {
        let mut one = json!({ "words": [{ "said": "for students" }], "sheet": { "points": [{ "part": "who", "text": "Students", "basis": "said" }, { "part": "who", "text": "In exam weeks", "basis": "guess" }], "next": [] } });
        assert_eq!(fills(&one), json!([null, 0.5, null, null, null, null, null]));
        confirm(&mut one, 1, "In exam weeks", true).unwrap();
        assert_eq!((&one["sheet"]["points"][1]["basis"], &one["words"][1]), (&json!("said"), &json!({ "asked": RIGHT, "said": "In exam weeks" })));
        assert!(confirm(&mut one, 0, "Students", false).is_err());
        confirm(&mut one, 1, "In exam weeks", false).unwrap();
        assert_eq!((&one["sheet"]["points"][1]["basis"], list(&one["words"]).len()), (&json!("guess"), 1));
        assert!(confirm(&mut one, 1, "Something else by now", true).is_err());
        assert!(confirm(&mut json!({}), 1, "x", true).is_err());
    }

    #[test]
    fn the_page_calls_the_parts_the_same() {
        let page = include_str!("../ui/src/idea.ts");
        for (part, name) in PARTS { assert!(page.contains(&format!("{part}: \"{name}\"")), "{part}") }
        for state in STATES { assert!(page.contains(&format!("{state}: \"")), "{state}") }
        assert!(page.contains(RIGHT));
        for (of, name) in BRIEF { assert!(page.contains(&format!("{of}: \"{name}\"")), "{of}") }
    }
}
