//! What an idea is here: versions that grow out of each other. Nothing in it is a score. It is kept as the JSON it is saved as, so what
//! a newer noguess wrote into one is still there once this one changed it.
use crate::helpers::{flat, list, now, push, text, words};
use serde_json::{Value, json};

/// The parts of an idea in their order, and what each is called: in ui/idea.ts too.
pub const PARTS: [(&str, &str); 6] = [
    ("problem", "The problem"), ("who", "Who it is for"), ("what", "What it is"), ("instead", "What they use today"), ("why", "Why they would switch"), ("risk", "What must be true"),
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

/// How much of each part is known, from 0 to 1; null where nothing is said about it yet.
pub fn fills(v: &Value) -> Value {
    PARTS.iter().map(|(part, _)| {
        let own: Vec<_> = points(v).iter().filter(|p| p["part"] == *part).collect();
        if own.is_empty() { Value::Null } else { json!(own.iter().filter(|p| p["basis"] != "guess").count() as f64 / own.len() as f64) }
    }).collect()
}

/// What was asked when the answer came out of a project's map.
pub const MAPPED: &str = "What does its nomiss map say?";
const RIGHT: &str = "Is this right?";

/// The person says a guess is right, or that it is a guess after all: what they said with a press they can take back, words of their own not.
pub fn confirm(v: &mut Value, n: usize, said: &str, right: bool) -> Result<(), String> {
    let press = json!({ "asked": RIGHT, "said": said });
    let pressed = |w: &Value| w["asked"] == RIGHT && w["said"] == said;
    let was = list(&v["words"]).iter().any(pressed);
    let point = v.pointer_mut(&format!("/sheet/points/{n}")).filter(|p| p["text"] == said && if right { p["basis"] == "guess" } else { was });
    let point = point.and_then(Value::as_object_mut).ok_or("That line changed meanwhile")?;
    point.insert("basis".into(), if right { "said" } else { "guess" }.into());
    point.shift_remove("by");
    if right { push(&mut v["words"], press) } else if let Some(all) = v["words"].as_array_mut() { all.retain(|w| !pressed(w)) }
    Ok(())
}

/// The guesses others call right are known from them now, and what they said of those is done with.
pub fn agree(idea: &mut Value, id: i64) -> Result<(), String> {
    let (left, right): (Vec<Value>, Vec<Value>) = list(&idea["heard"]).iter().cloned().partition(|h| !text(&h["said"]).is_empty());
    let v = version_mut(idea, id)?;
    for h in right {
        let mut all = v.pointer_mut("/sheet/points").and_then(Value::as_array_mut).into_iter().flatten();
        let Some(point) = all.find(|p| p["basis"] == "guess" && p["text"] == h["about"]) else { continue };
        (point["basis"], point["by"]) = ("said".into(), h["by"].clone());
        push(&mut v["words"], json!({ "asked": RIGHT, "said": h["about"], "by": h["by"] }));
    }
    idea["heard"] = left.into();
    Ok(())
}

/// A version and those it grew out of, back to the first.
pub fn roots<'a>(idea: &'a Value, v: &'a Value) -> Vec<&'a Value> {
    let all = list(&idea["versions"]);
    std::iter::successors(Some(v), |at| all.iter().find(|x| x["id"] == at["parent"])).take(all.len() + 1).collect()
}

/// The research a version stands on: its own, or that of the nearest version it grew out of.
pub fn research<'a>(idea: &'a Value, v: &'a Value) -> Option<&'a Value> {
    roots(idea, v).into_iter().map(|x| &x["research"]).find(|r| r.is_object())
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

/// Who said some words, where that was not the person.
type Of<'a> = Option<(&'static str, &'a str)>;

/// Claude gives with each point what it stands on, and that alone says what it is. A point is said when the words it gives are in what the
/// person said. It is found when it is a find itself, word for word, and that has its page's own words with it. Whatever Claude makes of a
/// find is a guess beside its link, and all else is a guess.
pub fn settle(raw: &Value, said: &[Value], found: Option<&Value>) -> Value {
    let said: Vec<(String, Of)> = said.iter().map(|w| {
        let of = if let Some(by) = w["by"].as_str().filter(|by| !by.is_empty()) { Some(("by", by)) } else if w["asked"] == MAPPED { Some(("from", "map")) } else { None };
        (format!(" {} ", words(text(&w["said"]))), of)
    }).collect();
    let finds: Vec<&Value> = found.into_iter().flat_map(finds).map(|(_, f)| f).collect();
    let points: Vec<Value> = list(&raw["points"]).iter().filter(|p| is_part(&p["part"])).filter_map(|p| {
        let (own, quote, find) = (text(&p["text"]), flat(text(&p["quote"])), nth(&p["find"]).and_then(|n| finds.get(n)));
        let shown = find.map(|f| shows(f)).unwrap_or_default();
        let says = if own.is_empty() { &shown } else { own };
        if says.is_empty() { return None }
        let mut point = json!({ "part": p["part"], "text": says, "basis": "guess" });
        // Their own words first: only what they did not say themselves is said by someone else, or by the map.
        let theirs: Vec<Of> = if own.is_empty() || words(&quote).chars().count() < 4 { vec![] } else { said.iter().filter(|(says, _)| says.contains(&format!(" {} ", words(&quote)))).map(|(_, of)| *of).collect() };
        if let Some(of) = theirs.iter().find(|of| of.is_none()).or(theirs.iter().find(|of| of.is_some_and(|(how, _)| how == "by"))).or(theirs.first()) {
            (point["basis"], point["quote"]) = ("said".into(), quote.into());
            if let Some((how, who)) = of { point[*how] = (*who).into() }
        } else if let Some(f) = find {
            for key in ["url", "date", "quote"] { if !f[key].is_null() { point[key] = f[key].clone() } }
            if words(says) == words(&shown) && !text(&f["quote"]).is_empty() && f["unknown"] != true && !is_unknown(says) { point["basis"] = "found".into() }
        }
        if !p["mark"].is_null() { point["mark"] = p["mark"].clone() }
        Some(point)
    }).collect();
    json!({ "points": points, "next": list(&raw["next"]).iter().map(text).filter(|n| !n.is_empty()).take(3).collect::<Vec<_>>() })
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

/// An earlier noguess called a line found by its link alone. Nobody looked on that page, so it is a guess, and keeps the link.
pub fn earlier(idea: &mut Value) {
    let points = idea.get_mut("versions").and_then(Value::as_array_mut).into_iter().flatten().filter_map(|v| v.pointer_mut("/sheet/points")?.as_array_mut()).flatten();
    for p in points { if p["basis"] == "found" && text(&p["quote"]).is_empty() { p["basis"] = "guess".into() } }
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
    fn a_point_is_found_only_when_its_page_says_it() {
        let is = |point: Value| one(point, "", &found());
        assert_eq!(is(json!({ "find": 1 })), json!({ "part": "who", "text": "A: Practice for a first date", "basis": "found", "url": "https://a.example/", "quote": "practise a first date", "date": "2020-02-16" }), "in the words of the find");
        assert_eq!(is(json!({ "find": "1", "text": "a: practice for a first date." }))["basis"], "found");
        assert_eq!(is(json!({ "find": 2, "basis": "found" })), json!({ "part": "who", "text": "Many are nervous", "basis": "guess", "url": "https://b.example/" }), "nobody saw it on that page");
        // What Claude makes of a page is not what the page says, and the page is there to compare with.
        let made = is(json!({ "find": 1, "basis": "found", "text": "Families and scholars must accept it" }));
        assert_eq!((&made["basis"], &made["url"], &made["quote"]), (&json!("guess"), &json!("https://a.example/"), &json!("practise a first date")));
        for none in [json!(0), json!(3), json!("x"), Value::Null] { assert_eq!(is(json!({ "find": none })), Value::Null, "there is no such find") }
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
            json!({ "part": "risk", "text": "A: Practice for a first date", "basis": "guess" }), json!({ "part": "what", "text": "An app", "basis": "guess" })];
        let now = |raw: Value| { let said = [json!({ "said": "for nurses, not students" })]; rework(&before, &raw, &said, &said, Some(&found()), true)["points"].take() };
        assert_eq!(now(json!({ "points": [] })), json!(before));
        assert_eq!(now(json!({ "points": [{ "replaces": 1, "part": "who", "text": "Nurses", "quote": "for nurses" }, { "replaces": null, "part": "why", "text": "It is cheap", "basis": "said" }], "gone": [3, 99, 0, "x"] })),
            json!([{ "part": "who", "text": "Nurses", "basis": "said", "quote": "for nurses" }, before[1], before[3], { "part": "why", "text": "It is cheap", "basis": "guess" }]));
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
        earlier(&mut idea);
        assert_eq!(idea["versions"][1]["sheet"]["points"][0], json!({ "text": "a", "basis": "guess", "url": "https://a.example/" }));
        assert_eq!((&idea["versions"][1]["sheet"]["points"][1]["basis"], &idea["versions"][1]["sheet"]["points"][2]["basis"]), (&json!("said"), &json!("found")));
        for broken in [json!([]), json!("x"), json!({ "versions": [7, { "sheet": { "points": [3] } }] })] { earlier(&mut broken.clone()) }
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
        assert_eq!(fills(&one), json!([null, 0.5, null, null, null, null]));
        confirm(&mut one, 1, "In exam weeks", true).unwrap();
        assert_eq!((fills(&one)[1].as_f64(), &one["words"][1]), (Some(1.0), &json!({ "asked": RIGHT, "said": "In exam weeks" })));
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
    }
}
