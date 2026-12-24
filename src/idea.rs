//! What an idea is here: versions that grow out of each other. Nothing in it is a score. It is kept as the JSON it is saved as, so what
//! a newer noguess wrote into one is still there once this one changed it.
use crate::helpers::{link, list, now, push, text, words};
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

/// A new search adds to what was found before: what stands on an earlier link must keep it.
pub fn add(before: Option<&Value>, mut found: Value) -> Value {
    let Some(before) = before else { return found };
    for kind in FINDS {
        let had: Vec<Value> = list(&before[kind]).iter().filter(|x| !list(&found[kind]).iter().any(|y| y["url"] == x["url"] && y["text"] == x["text"])).cloned().collect();
        for x in had { push(&mut found[kind], x) }
    }
    if text(&found["gap"]).is_empty() { found["gap"] = before["gap"].clone() }
    found
}

/// Who said some words, where that was not the person.
type Of<'a> = Option<(&'static str, &'a str)>;

/// A model says where each point comes from; this checks it. A point counts as said only when its quote is in the person's own words, and as
/// found only when its link is one the research brought back. Everything else is a guess.
pub fn settle(raw: &Value, said: &[Value], found: Option<&Value>) -> Value {
    let said: Vec<(String, Of)> = said.iter().map(|w| {
        let of = if let Some(by) = w["by"].as_str().filter(|by| !by.is_empty()) { Some(("by", by)) } else if w["asked"] == MAPPED { Some(("from", "map")) } else { None };
        (format!(" {} ", words(text(&w["said"]))), of)
    }).collect();
    let known = |url: &str| found.is_some_and(|found| FINDS.iter().any(|kind| list(&found[kind]).iter().any(|f| f["url"] == url)));
    let points: Vec<Value> = list(&raw["points"]).iter().filter(|p| is_part(&p["part"]) && !text(&p["text"]).is_empty()).map(|p| {
        let (quote, url) = (words(text(&p["quote"])), link(text(&p["url"])));
        let mut point = json!({ "part": p["part"], "text": text(&p["text"]), "basis": "guess" });
        // Their own words first: only what they did not say themselves is said by someone else, or by the map.
        let theirs: Vec<Of> = if p["basis"] == "said" && quote.chars().count() > 3 { said.iter().filter(|(says, _)| says.contains(&format!(" {quote} "))).map(|(_, of)| *of).collect() } else { vec![] };
        if let Some(of) = theirs.iter().find(|of| of.is_none()).or(theirs.iter().find(|of| of.is_some_and(|(how, _)| how == "by"))).or(theirs.first()) {
            point["basis"] = "said".into();
            if let Some((how, who)) = of { point[*how] = (*who).into() }
        } else if p["basis"] == "found" && !url.is_empty() && known(url) {
            (point["basis"], point["url"]) = ("found".into(), url.into());
        }
        point
    }).collect();
    json!({ "points": points, "next": list(&raw["next"]).iter().map(text).filter(|n| !n.is_empty()).take(3).collect::<Vec<_>>() })
}

/// What the news does not touch stays as it was, word for word and with its source: a model says only what is new, what that takes the place
/// of, and what is gone.
pub fn rework(before: &[Value], raw: &Value, said: &[Value], found: Option<&Value>) -> Value {
    let nth = |n: &Value| n.as_u64().or(text(n).parse().ok()).and_then(|n| (n as usize).checked_sub(1)).filter(|n| *n < before.len());
    let mut all: Vec<Option<Value>> = before.iter().cloned().map(Some).collect();
    for n in list(&raw["gone"]).iter().filter_map(nth) { all[n] = None }
    for p in list(&raw["points"]) {
        let Some(point) = settle(&json!({ "points": [p] }), said, found)["points"].get_mut(0).map(Value::take) else { continue };
        let named = nth(&p["replaces"]);
        let again = |x: &Option<Value>| x.as_ref().is_some_and(|x| x["part"] == point["part"] && words(text(&x["text"])) == words(text(&point["text"])));
        match named.or_else(|| all.iter().position(again)) {
            None => all.push(Some(point)),
            // One that is only said again is no less known.
            Some(at) if named.is_some() || point["basis"] != "guess" => all[at] = Some(point),
            Some(_) => {}
        }
    }
    json!({ "points": all.into_iter().flatten().collect::<Vec<_>>(), "next": settle(raw, said, None)["next"] })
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
        json!({ "at": "", "others": [{ "name": "A", "text": "a", "url": "https://a.example/" }], "support": [], "against": [], "gap": "", "answers": [] })
    }
    fn basis(mut point: Value, said: &str) -> Value {
        (point["part"], point["text"]) = ("who".into(), "x".into());
        settle(&json!({ "points": [point] }), &[json!({ "said": said })], Some(&found()))["points"][0]["basis"].take()
    }

    #[test]
    fn a_point_is_said_only_when_the_quote_is_in_the_persons_own_words() {
        let said = "Students at my university lose their notes";
        assert_eq!(basis(json!({ "basis": "said", "quote": "students at MY university" }), said), "said");
        assert_eq!(basis(json!({ "basis": "said", "quote": "teachers at my school" }), said), "guess");
        assert_eq!(basis(json!({ "basis": "said", "quote": "tudents at" }), said), "guess", "half a word is no quote");
        assert_eq!(basis(json!({ "basis": "said" }), said), "guess");
        assert_eq!(basis(json!({ "basis": "said", "quote": "الطلاب في الجامعة" }), "عايز أساعد الطلاب في الجامعة."), "said");
        assert_eq!(basis(json!({ "basis": "said", "quote": "أساعد الطُّلاب" }), "عايز اساعد الطلاب"), "said", "put right, it is still theirs");
    }

    #[test]
    fn a_point_is_found_only_when_the_research_has_its_link() {
        assert_eq!(basis(json!({ "basis": "found", "url": "https://a.example/" }), ""), "found");
        assert_eq!(basis(json!({ "basis": "found", "url": "https://made-up.example/" }), ""), "guess");
        assert_eq!(basis(json!({ "basis": "certain" }), ""), "guess");
        // A search whose own link was lost is no reason to believe a point without one.
        let broken = json!({ "others": [{ "name": "A", "text": "a", "url": "" }] });
        assert_eq!(settle(&json!({ "points": [{ "part": "who", "text": "x", "basis": "found" }] }), &[], Some(&broken))["points"][0]["basis"], "guess");
    }

    #[test]
    fn what_is_not_a_point_is_left_out() {
        assert_eq!(settle(&json!({ "points": [null, { "part": "score", "text": "9/10" }, { "part": "who", "text": " " }], "next": "x" }), &[], None), json!({ "points": [], "next": [] }));
        assert_eq!(settle(&Value::Null, &[], None), json!({ "points": [], "next": [] }));
    }

    #[test]
    fn what_only_the_map_said_is_not_the_persons_own_words() {
        let said = [json!({ "asked": MAPPED, "said": "Socks vanish\nPets wear them" }), json!({ "said": "cats wear them" }), json!({ "said": "dogs do", "by": "Mia" })];
        let of = |quote: &str| settle(&json!({ "points": [{ "part": "who", "text": "x", "basis": "said", "quote": quote }] }), &said, None)["points"][0].take();
        assert_eq!(of("Socks vanish")["from"], "map");
        assert_eq!(of("wear them"), json!({ "part": "who", "text": "x", "basis": "said" }), "said by both is said by the person");
        assert_eq!(of("dogs do")["by"], "Mia");
    }

    #[test]
    fn news_changes_only_the_points_it_is_about() {
        let before = [json!({ "part": "who", "text": "Students", "basis": "said" }), json!({ "part": "why", "text": "It is near", "basis": "found", "url": "https://a.example/" }),
            json!({ "part": "risk", "text": "They come back", "basis": "guess" }), json!({ "part": "what", "text": "An app", "basis": "guess" })];
        let now = |raw: Value| rework(&before, &raw, &[json!({ "said": "for nurses, not students" })], Some(&found()))["points"].take();
        assert_eq!(now(json!({ "points": [] })), json!(before));
        assert_eq!(now(json!({ "points": [{ "replaces": 1, "part": "who", "text": "Nurses", "basis": "said", "quote": "for nurses" }, { "replaces": null, "part": "why", "text": "It is cheap", "basis": "said" }], "gone": [3, 99, 0, "x"] })),
            json!([{ "part": "who", "text": "Nurses", "basis": "said" }, before[1], before[3], { "part": "why", "text": "It is cheap", "basis": "guess" }]));
        assert_eq!(now(json!({ "points": [{ "part": "who", "text": "students.", "basis": "guess" }, { "part": "risk", "text": "They come back", "basis": "found", "url": "https://a.example/" }, { "replaces": 4, "part": "nothing", "text": "x" }] })),
            json!([before[0], before[1], { "part": "risk", "text": "They come back", "basis": "found", "url": "https://a.example/" }, before[3]]), "said again it is no less known, and what is no point takes nobody's place");
        assert_eq!(points(&json!({ "sheet": rework(&[], &json!({ "points": [{ "part": "who", "text": "Nurses", "basis": "guess" }] }), &[], None) })).len(), 1);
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
