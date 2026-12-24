//! What becomes of what Claude answers: what goes where, and what does not count.
mod common;
use common::{Ours, all, soon};
use serde_json::{Value, json};
use std::fs;
use std::thread;

/// What stands around an idea in an export, as the page asks for it with the first line of an idea.
const LABELS: [&str; 2] = ["The problem", "Known"];

#[test]
fn each_kind_of_answer_goes_where_it_belongs() {
    let ours = Ours::new("answers");
    let id = ours.create("تطبيق للطلبة");
    ours.work(&id, json!({ "do": "ask", "v": 1 }), json!({ "questions": [{ "q": "Who?", "options": ["Students"] }, { "q": " " }] })).unwrap();
    assert_eq!(ours.get(&id)["versions"][0]["questions"], json!([{ "q": "Who?", "options": ["Students"] }]));
    let given = json!({ "do": "answer", "v": 1, "answers": [{ "q": "Who?", "said": "Students" }, { "q": "Price?", "how": "suggest" }, { "q": "Where?", "how": "later" }, { "q": "Rivals?", "how": "look up" }] });
    let idea = ours.work(&id, given, json!({ "text": "الطلبة", "change": "c", "lang": "ar-EG", "points": [{ "part": "who", "text": "x", "basis": "said", "quote": "students" }, { "part": "why", "text": "y", "basis": "said", "quote": "Price" }] })).unwrap();
    assert_eq!(idea["open"], json!([{ "q": "Where?", "how": "later" }, { "q": "Rivals?", "how": "look up" }]));
    let made = &idea["versions"][1];
    assert_eq!((&made["text"], &made["title"], &idea["lang"]), (&json!("الطلبة"), &json!("c"), &json!("ar")), "no letter is lost on the way");
    assert_eq!(made["words"], json!([{ "said": "تطبيق للطلبة" }, { "asked": "Who?", "said": "Students" }]));
    assert_eq!(all(&made["sheet"]["points"], "basis"), ["said", "guess"], "a question is not the person's words");
    let later = ours.act(&id, json!({ "do": "answer", "v": 2, "answers": [{ "q": "When?", "how": "later" }] })).unwrap();
    assert_eq!(later["versions"].as_array().unwrap().len(), 2, "nothing known, nothing new");
    assert_eq!(ours.act(&id, json!({ "do": "answer", "v": 2, "answers": [{ "q": "When?" }] })).unwrap_err(), "Answer at least one first");
}

#[test]
fn an_invented_link_is_dropped_and_a_second_search_keeps_what_the_first_found() {
    let ours = Ours::new("links");
    let id = ours.create("Lending tools");
    let look = |v: u8, found: &[&str], pages: &str| {
        let others: Vec<Value> = found.iter().map(|url| json!({ "name": "n", "text": url, "url": url })).collect();
        ours.claude(&[json!({ "type": "user", "message": { "content": [{ "type": "tool_result", "content": pages }] } })], &json!({ "others": others }).to_string());
        ours.act(&id, json!({ "do": "look", "v": v })).unwrap()
    };
    look(1, &["https://one.example/a/", "https://one.example/a-made-up", "https://made-up.example"], r#"é Links: [{"url":"https://one.example/a"}]"#);
    ours.work(&id, json!({ "do": "say", "v": 1, "said": "for students" }), json!({ "text": "é", "points": [] })).unwrap();
    let idea = look(2, &["https://two.example"], r#"é [{"url":"https://two.example/"}]"#);
    assert_eq!(all(&idea["versions"][0]["research"]["others"], "url"), ["https://one.example/a/"]);
    assert_eq!(all(&idea["versions"][1]["research"]["others"], "url"), ["https://two.example", "https://one.example/a/"]);
}

#[test]
fn a_direction_names_only_parts_there_are_and_becomes_a_version_under_its_own_name() {
    let ours = Ours::new("directions");
    let id = ours.create("One");
    let turned = ours.work(&id, json!({ "do": "turn", "v": 1 }), json!({ "directions": [{ "title": "Ask, never list", "change": "c", "text": "é", "parts": ["what", "what", "price", 3, "risk"] }, { "title": "Without a text", "change": "c" }] })).unwrap();
    assert_eq!(turned["versions"][0]["directions"], json!([{ "title": "Ask, never list", "change": "c", "text": "é", "cost": "", "parts": ["what", "risk"] }]));
    let taken = ours.work(&id, json!({ "do": "take", "v": 1, "n": 0 }), json!({ "title": "Another name", "text": "é", "points": [{ "part": "price", "text": "x", "basis": "guess" }, { "part": "who", "text": "y", "basis": "guess" }] })).unwrap();
    assert_eq!((&taken["versions"][1]["title"], all(&taken["versions"][1]["sheet"]["points"], "part")), (&json!("Ask, never list"), vec!["who"]));
    assert_eq!(ours.act(&id, json!({ "do": "take", "v": 1, "n": 4 })).unwrap_err(), "That direction is gone");
}

#[test]
fn a_reply_without_the_idea_in_it_changes_nothing() {
    let ours = Ours::new("empty");
    let id = ours.create("One");
    let before = ours.get(&id);
    assert_eq!(ours.work(&id, json!({ "do": "say", "v": 1, "said": "more" }), json!({ "note": "é" })).unwrap_err(), "The answer came back empty");
    assert_eq!(ours.act(&id, json!({ "do": "say", "v": 1, "said": " " })).unwrap_err(), "Write it first");
    assert_eq!(ours.get(&id), before);
}

/// Asks for an export in these languages, each with the lines that one sees first and the rest.
fn speak(ours: &Ours, id: &str, to: &[Value]) -> Result<Value, String> {
    ours.act(id, json!({ "do": "translate", "v": 1, "out": to }))
}
fn to(lang: &str, name: Option<&str>, seen: &[&str], rest: &[&str]) -> Value {
    json!({ "lang": lang, "name": name, "seen": seen, "rest": rest })
}
/// What Claude was asked to say in another language since the last time, a list for each time it was asked.
fn asked(ours: &Ours) -> Vec<Vec<String>> {
    ours.log("asked").iter().map(|line| serde_json::from_str::<Value>(line).unwrap().as_object().unwrap().values().map(|line| line.as_str().unwrap().into()).collect()).collect()
}

#[test]
fn an_export_is_said_in_another_language_once_and_later_only_what_is_new_in_it() {
    let ours = Ours::new("languages");
    let id = ours.create("Socks \"vanish\"");
    let first = speak(&ours, &id, &[to("fr", Some("French"), &["The problem", "Known", "Socks \"vanish\""], &[])]).unwrap();
    assert_eq!((&first["out"], &first["told"]["fr"]["Socks \"vanish\""]), (&json!(["fr"]), &json!("é French: Socks \"vanish\"")));
    assert_eq!(asked(&ours), [["The problem", "Known", "Socks \"vanish\""]]);
    ours.work(&id, json!({ "do": "say", "v": 1, "said": "at night" }), json!({ "title": "At night", "text": "Socks vanish at night, é", "points": [] })).unwrap();
    let both = speak(&ours, &id, &[to("fr", Some("French"), &["Socks vanish at night, é", "At night", "Known"], &[]), to("en", Some("English"), &[], &[])]).unwrap();
    assert_eq!(both["out"], json!(["fr", "en"]));
    assert_eq!(asked(&ours), [["Socks vanish at night, é", "At night"]], "its own language needs no model");
    let told = fs::read_dir(&ours.at).unwrap().flatten().map(|file| file.path()).filter(|file| file.to_string_lossy().contains("told.")).map(|file| fs::read_to_string(file).unwrap()).find(|told| told.contains("At night")).unwrap();
    assert!(told.contains("<data>\nSocks \"vanish\"\n->\né French: Socks \"vanish\"\n</data>"), "it is told how it was said before: {told}");
    assert_eq!(speak(&ours, &id, &[]).unwrap()["out"], json!([]), "as it is");
    let other = ours.create("Shoes too");
    let next = speak(&ours, &other, &[to("fr", Some("French"), &["The problem", "Known", "Shoes too"], &[])]).unwrap();
    assert_eq!(asked(&ours), [["Shoes too"]], "what stands around an idea is the same for every idea");
    for label in LABELS { assert_eq!(next["told"]["fr"][label], format!("é French: {label}"), "and it has that too") }
}

#[test]
fn a_long_idea_is_said_in_rounds_what_one_sees_first_then_the_rest_in_parts() {
    let ours = Ours::new("rounds");
    let id = ours.create("One");
    let (long, rest) = ("x".repeat(1500), [0, 1, 2, 3, 4].map(|n| n.to_string().repeat(1200)));
    let rest: Vec<&str> = rest.iter().map(String::as_str).collect();
    let welsh = |seen: &[&str]| speak(&ours, &id, &[to("cy", Some("Welsh"), seen, &rest)]).unwrap();
    welsh(&[&long]);
    assert_eq!(asked(&ours), [[&*long]]);
    let told = welsh(&[]);
    let mut parts = asked(&ours).into_iter().map(|part| part.len()).collect::<Vec<_>>();
    parts.sort();
    assert_eq!(parts, [1, 2, 2]);
    for line in rest { assert_eq!(told["told"]["cy"][line], format!("é Welsh: {line}")) }
}

#[test]
fn a_language_only_the_model_knows_goes_by_its_code_and_a_line_that_is_lost_loses_nothing() {
    let ours = Ours::new("lost");
    let id = ours.create("Socks vanish");
    fs::write(ours.at.join("lang"), "arz").unwrap();
    assert_eq!(speak(&ours, &id, &[to("how they talk in Cairo", None, &["Socks vanish"], &[])]).unwrap()["out"], json!(["arz"]));
    fs::write(ours.at.join("loses"), "Known").unwrap();
    assert_eq!(speak(&ours, &id, &[to("nl", Some("Dutch"), &["Socks vanish", "Known"], &[])]).unwrap_err(), "Some lines were not translated");
    let idea = speak(&ours, &id, &[to("arz", Some("Egyptian Arabic"), &["Socks vanish"], &[])]).unwrap();
    assert_eq!((&idea["out"], idea["told"].as_object().unwrap().len()), (&json!(["arz"]), 1));
}

#[test]
fn what_others_said_of_an_idea_is_known_from_them_once_the_person_takes_it_in() {
    let ours = Ours::new("heard");
    let id = ours.create("Lend tools");
    let heard = |by: &str, about: &str, said: &str, at: &str| json!({ "by": by, "about": about, "said": said, "at": at });
    ours.change(&id, |idea| {
        idea["open"] = json!([{ "q": "Who pays?", "how": "later" }]);
        idea["versions"][0]["sheet"] = json!({ "next": [], "points": [{ "part": "who", "text": "Neighbours", "basis": "guess" }, { "part": "why", "text": "It is free", "basis": "guess" }] });
        idea["heard"] = json!([heard("Sara", "Neighbours", "", "1"), heard("Omar", "Neighbours", "", "2"), heard("Omar", "no such line", "", "3"), heard("Sara", "Who pays?", "The landlord does", "4"), heard("Lena", "", "I would use it", "5")]);
    });
    let left = ours.act(&id, json!({ "do": "unhear", "v": 1, "heard": [{ "by": "Lena", "at": "4" }] })).unwrap();
    assert_eq!(left["heard"].as_array().unwrap().len(), 5, "each only by who said it");
    // Claude takes its time, and someone says something meanwhile.
    ours.claude(&[], &json!({ "text": "é", "points": [{ "part": "who", "text": "Neighbours", "basis": "guess" }, { "part": "what", "text": "The landlord pays", "basis": "said", "quote": "the landlord does" }] }).to_string());
    ours.does("claude", r#"cat > "$HERE/told"; touch "$HERE/at"; while [ ! -f "$HERE/on" ]; do sleep 0.01; done; cat "$HERE/reply.1" "$HERE/reply.2""#);
    let idea = thread::scope(|scope| {
        let taking = scope.spawn(|| ours.act(&id, json!({ "do": "hear", "v": 1 })).unwrap());
        assert!(soon(|| ours.at.join("at").exists()));
        ours.change(&id, |idea| idea["heard"].as_array_mut().unwrap().push(heard("Max", "", "Me too", "7")));
        fs::write(ours.at.join("on"), "").unwrap();
        taking.join().unwrap()
    });
    assert_eq!(all(&ours.get(&id)["heard"], "by"), ["Max"], "what someone says meanwhile waits for the next time");
    assert!(ours.read("told").contains("Who pays?\n-> Sara, who was shown the idea: The landlord does\nLena, who was shown the idea: I would use it"));
    let (was, is) = (&idea["versions"][0]["sheet"]["points"], &idea["versions"][1]);
    assert_eq!((all(was, "basis"), all(was, "by")), (vec!["said", "guess"], vec!["Sara", ""]));
    assert_eq!(is["words"], json!([{ "said": "Lend tools" }, { "asked": "Is this right?", "said": "Neighbours", "by": "Sara" }, { "asked": "Who pays?", "said": "The landlord does", "by": "Sara" }, { "said": "I would use it", "by": "Lena" }]));
    let points = &is["sheet"]["points"];
    assert_eq!((all(points, "text"), all(points, "basis"), all(points, "by")), (vec!["Neighbours", "It is free", "The landlord pays"], vec!["said", "guess", "said"], vec!["Sara", "", "Sara"]));
    ours.change(&id, |idea| idea["heard"] = json!([]));
    assert_eq!(ours.act(&id, json!({ "do": "hear", "v": 2 })).unwrap_err(), "Nobody said anything yet");
    // Only that a guess is right: no model is needed, and nothing new to read.
    ours.change(&id, |idea| idea["heard"] = json!([heard("Omar", "It is free", "", "6")]));
    ours.does("claude", "exit 1");
    let sure = ours.act(&id, json!({ "do": "hear", "v": 2 })).unwrap();
    assert_eq!((sure["versions"].as_array().unwrap().len(), &sure["heard"], &sure["versions"][1]["sheet"]["points"][1]), (2, &json!([]), &json!({ "part": "why", "text": "It is free", "basis": "said", "by": "Omar" })));
}

#[test]
fn what_is_searched_for_and_written_shows_while_it_is_made_and_no_guess_shows_as_anything_else() {
    let ours = Ours::new("live");
    let (id, url) = (ours.create("Lending tools"), "https://www.one.example/a");
    let says = |parts: &[&str]| -> Vec<Value> { [json!({ "type": "stream_event", "event": { "type": "message_start" } })].into_iter().chain(parts.iter().map(|text| json!({ "type": "stream_event", "event": { "type": "content_block_delta", "delta": { "type": "text_delta", "text": text } } }))).collect() };
    let tool = |id: &str, query: &str| json!({ "type": "assistant", "message": { "content": [{ "type": "tool_use", "id": id, "name": "WebSearch", "input": { "query": query } }] } });
    let result = |id: &str, content: String| json!({ "type": "user", "message": { "content": [{ "type": "tool_result", "tool_use_id": id, "content": content }] } });
    let watch = |body: Value, before: Vec<Value>, answer: Value| {
        let mut ahead = vec![];
        ours.claude(&before, &answer.to_string());
        let _ = ours.watch(&format!("POST /api/ideas/{id}"), Some(body), &mut ahead);
        ahead
    };
    let each = |ahead: &[Value], what: &dyn Fn(&Value) -> String| { let mut seen: Vec<String> = ahead.iter().map(what).collect(); seen.dedup(); seen };

    let mut before = says(&["I will look at {\"text\": \"this\"}", " first."]);
    before.extend([tool("a", "lending tools"), result("a", format!("Links: [{{\"url\":\"{url}\"}},{{\"url\":\"{url}/b\"}},{{\"url\":\"https://two.example/\"}}] {{\"url\":\"nonsense\"}}")), tool("b", "é drill")]);
    before.extend(says(&["{\"others\": [{\"na", "me\": \"n\""]));
    let ahead = watch(json!({ "do": "look", "v": 1 }), before, json!({ "others": [{ "name": "n", "text": "t", "url": url }] }));
    let searched = |now: &Value| now["searched"].as_array().unwrap().iter().map(|s| format!("{}: {}", s["words"].as_str().unwrap(), if s["pages"].is_null() { "?".into() } else { all(&s["pages"], "name").join(",") })).collect::<Vec<_>>().join("; ");
    assert_eq!(each(&ahead, &searched), ["", "lending tools: ?", "lending tools: one.example,two.example", "lending tools: one.example,two.example; é drill: ?"]);
    assert_eq!(each(&ahead, &|now| now["at"].to_string()), ["\"text\"", "\"\"", "\"others\""]);
    assert_eq!(ahead.last().unwrap()["text"], "", "what it says before a search passes for the answer");

    let raw = json!({ "title": "Only tools", "text": "Tools, and é.", "points": [{ "part": "what", "text": "Tools.", "basis": "said", "quote": "made up" }, { "part": "price", "text": "t", "basis": "said" }], "next": ["Ask"] });
    let letters: Vec<char> = raw.to_string().chars().collect();
    let pieces: Vec<String> = letters.chunks(7).map(|piece| piece.iter().collect()).collect();
    let ahead = watch(json!({ "do": "say", "v": 1, "said": "tools" }), says(&pieces.iter().map(String::as_str).collect::<Vec<_>>()), raw);
    let texts = each(&ahead, &|now| now["text"].as_str().unwrap().into());
    assert!(texts.len() > 3 && texts.windows(2).all(|two| two[1].starts_with(&two[0])) && texts.last().unwrap() == "Tools, and é.", "{texts:?}");
    assert_eq!(each(&ahead, &|now| now["at"].as_str().unwrap().into()).join(" ").trim(), "title text points next");
    assert_eq!(each(&ahead, &|now| now["part"].to_string()), ["null", "\"what\""], "it is at a part there is not");
    for now in &ahead {
        let keys: Vec<&String> = now.as_object().unwrap().keys().collect();
        assert!(keys == ["searched", "at", "text", "names"] || keys == ["searched", "at", "text", "names", "part"], "what it says of a guess goes out before it is checked: {now}");
    }
    let ahead = watch(json!({ "do": "turn", "v": 1 }), says(&["{\"directions\": [{\"title\": \"Only lad", "ders\", \"change\": \"c\"}, {\"tit", "le\": \"Free"]), json!({}));
    assert_eq!(ahead.last().unwrap()["names"], json!(["Only ladders", "Free"]));
}
