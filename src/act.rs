//! Everything that happens to an idea, as the page asks for it.
use crate::handover::{beside, hand, spot};
use crate::helpers::{self, list, push, text};
use crate::idea::{self, STATES, WAY, add, agree, another, asked_so_far, blind, brief, briefed, confirm, copied, dated, each_mut, finds, grow, numbers, quiet, research, version, version_mut};
use crate::local::{choose, install, nomiss, place, short};
use crate::run::{On, Seen};
use crate::think::{self, Made};
use crate::{store, store::change};
use serde_json::Value;
use std::cell::{Cell, RefCell};
use std::fs;
use std::sync::atomic::AtomicBool;
use std::thread;

/// `v` is the version on the screen, which may not be the newest. Gives the idea as it is then.
pub fn act(id: &str, body: &Value, gone: &AtomicBool, say: &dyn Fn(Value)) -> Result<Value, String> {
    let last = RefCell::new(Value::Null);
    let seen = |now: &Seen| {
        let now = think::live(now);
        if *last.borrow() != now { say(now.clone()); last.replace(now); }
    };
    let spent = Cell::default();
    let on = On { gone, seen: Some(&seen), spent: &spent };
    // It goes with the version it was for. Where Claude Code counts none there is none.
    let paid = |v: &mut Value| { let all = v["tokens"].as_u64().unwrap_or(0) + spent.get(); if all > 0 { v["tokens"] = all.into() } };
    let (idea, n, since) = (store::get(id)?, body["v"].as_i64().unwrap_or(0), helpers::now());
    let (v, words) = (version(&idea, n)?, |key: &str| text(&body[key]));
    let (found, open) = (research(&idea, v), list(&idea["open"]));
    // What they answered goes along with whatever makes a new version: it would stay behind with this one.
    let given: Vec<(&str, &str, &str)> = list(&body["answers"]).iter().map(|a| (text(&a["q"]), text(&a["said"]), text(&a["how"]))).filter(|(q, said, how)| !q.is_empty() && !(said.is_empty() && how.is_empty())).collect();
    let now: Vec<_> = given.iter().filter(|(_, said, how)| !said.is_empty() || *how == "suggest").collect();
    let keep = |idea: &mut Value| {
        if let Some(open) = idea["open"].as_array_mut() { open.retain(|o| !given.iter().any(|(q, ..)| o["q"] == *q)) }
        for (q, said, how) in &given { if said.is_empty() && ["later", "look up"].contains(how) { push(&mut idea["open"], json!({ "q": q, "how": how })) } }
        // They are done with those, whoever opens that version again.
        let asked = version_mut(idea, n).ok().and_then(|v| v.get_mut("questions")).and_then(Value::as_array_mut).into_iter().flatten();
        for one in asked { if given.iter().any(|(q, ..)| one["q"] == *q) { one["done"] = true.into() } }
    };
    // The model works on what was read above; what it made goes into the idea as it is by then.
    let grown = |from: &Value, news: &str, said: Vec<Value>, title: &str, also: &dyn Fn(&mut Value)| {
        let news: Vec<String> = now.iter().map(|(q, said, _)| format!("{q}\n-> {}", if said.is_empty() { "They do not know. Suggest the likeliest answer, as a guess." } else { said }))
            .chain((!news.is_empty()).then(|| news.into())).collect();
        let said: Vec<Value> = now.iter().filter(|(_, said, _)| !said.is_empty()).map(|(q, said, _)| json!({ "asked": q, "said": said })).chain(said).collect();
        // What was found, or what someone else says, takes back nothing that the person said.
        let spoke = !said.is_empty() && !["use", "hear"].contains(&words("do"));
        let Made { name, lang, mut it } = think::fold(from, &news.join("\n"), said, found, spoke, &on)?;
        if !title.is_empty() { it["title"] = title.into() }
        // It knows what was there by then: a night that was over later is none of its own (copied in ui/src/idea.ts).
        it["at"] = since.as_str().into();
        paid(&mut it);
        // Its lines do not tell: all that was found may be left out, or be a guess.
        if words("do") == "use" { it["used"] = true.into() }
        change(id, |idea| {
            keep(idea);
            also(idea);
            if let Some(lang) = lang { idea["lang"] = lang.into() }
            grow(idea, n, it, &name)
        })
    };
    let nothing: &dyn Fn(&mut Value) = &|_| {};
    // What it made of a version stands there, made with the idea as it is by then.
    let puts = |key: &str, made: &dyn Fn(&mut Value) -> Result<Value, String>| change(id, |idea| {
        let made = made(idea)?;
        let v = version_mut(idea, n)?;
        v[key] = made;
        paid(v);
        Ok(())
    });
    // A page that was left open may mean another try than the one there is now.
    let is_it = |idea: &Value| if body["it"].is_string() && idea["try"]["at"] == body["it"] { Ok(()) } else { Err("That try is gone".to_string()) };
    let leave = |idea: &mut Value| if let Some(idea) = idea.as_object_mut() { idea.shift_remove("try"); };
    match words("do") {
        // Once: a page that was left open would undo what they said since.
        "read" => {
            if v["sheet"].is_object() { return Ok(idea) }
            let (Made { name, lang, it }, asks) = think::read(v, found, &on)?;
            puts("sheet", &|idea| {
                let there = version(idea, n)?["sheet"].clone();
                if there.is_object() { return Ok(there) }
                if !name.is_empty() { idea["name"] = name.as_str().into() }
                if let Some(lang) = &lang { idea["lang"] = lang.as_str().into() }
                if !asks.is_empty() { version_mut(idea, n)?["questions"] = asks.clone().into() }
                Ok(it.clone())
            })
        }
        "say" => {
            let said = words("said");
            if said.is_empty() { return Err("Write it first".into()) }
            grown(v, said, vec![json!({ "said": said })], "", nothing)
        }
        "ask" => {
            let about = quiet(&idea, v);
            let new = if about.is_empty() { vec![] } else { think::questions(v, found, &about, &asked_so_far(&idea), &on)? };
            if new.is_empty() {
                change(id, |idea| { version_mut(idea, n)?["asked"] = true.into(); Ok(()) })?;
                return Err("There is nothing left to ask".into())
            }
            puts("questions", &|idea| Ok(list(&version(idea, n)?["questions"]).iter().filter(|q| q["done"] == true).chain(&new).cloned().collect()))
        }
        "answer" => {
            if given.is_empty() { return Err("Answer at least one first".into()) }
            if now.is_empty() { return change(id, |idea| { keep(idea); Ok(()) }) }
            grown(v, "", vec![], "", nothing)
        }
        // What the people they showed it to say: which guesses are right is known from them at once, all else is worked in like an answer.
        "hear" => {
            let all = list(&idea["heard"]);
            if all.is_empty() { return Err("Nobody said anything yet".into()) }
            let told: Vec<&Value> = all.iter().filter(|h| !text(&h["said"]).is_empty()).collect();
            let sure = change(id, |idea| agree(idea, n))?;
            if told.is_empty() { return Ok(sure) }
            let news: Vec<String> = told.iter().map(|h| {
                let about = Some(text(&h["about"])).filter(|about| !about.is_empty()).map_or(String::new(), |about| format!("{about}\n-> "));
                format!("{about}{}, who was shown the idea: {}", text(&h["by"]), text(&h["said"]))
            }).collect();
            let said = told.iter().map(|h| {
                let mut word = if text(&h["about"]).is_empty() { json!({}) } else { json!({ "asked": h["about"] }) };
                (word["said"], word["by"]) = (h["said"].clone(), h["by"].clone());
                word
            }).collect();
            grown(version(&sure, n)?, &news.join("\n"), said, "", &|idea| {
                if let Some(heard) = idea["heard"].as_array_mut() { heard.retain(|h| !told.iter().any(|t| t["by"] == h["by"] && t["at"] == h["at"])) }
            })
        }
        "unhear" => change(id, |idea| {
            let gone = list(&body["heard"]);
            if let Some(heard) = idea["heard"].as_array_mut() { heard.retain(|h| !gone.iter().any(|gone| gone["by"] == h["by"] && gone["at"] == h["at"])) }
            Ok(())
        }),
        "turn" => {
            let ways = think::directions(v, found, words("part"), &on)?;
            puts("directions", &|_| Ok(ways.clone()))
        }
        "take" => {
            let way = body["n"].as_u64().and_then(|n| list(&v["directions"]).get(n as usize)).filter(|way| way["title"] == body["title"]).ok_or("That direction is gone")?;
            let change = text(&way["change"]);
            grown(v, &format!("They chose this direction: {change}\n{}", text(&way["text"])), vec![json!({ "asked": WAY, "said": change })], text(&way["title"]), &|idea| {
                // What was found to try is about the idea as it was. One that is under way goes on.
                if idea["try"]["since"].is_null() { leave(idea) }
            })
        }
        "look" if body["again"] == true => {
            let Some(web) = found.filter(|web| blind(web)) else { return Ok(idea) };
            let seen = think::look_again(v, web, &on)?;
            puts("research", &|idea| Ok(add(research(idea, version(idea, n)?).filter(|web| !blind(web)), seen.clone())))
        }
        "look" => {
            let seen = think::look(v, found, open, &on)?;
            puts("research", &|idea| {
                if let Some(all) = idea["open"].as_array_mut() {
                    all.retain(|o| !finds(&seen).any(|(_, f)| f["q"] == o["q"]));
                    // What it did not find is looked up again when they search again, and is no reason to do so.
                    for o in all { if o["how"] == "look up" && open.contains(o) { o["looked"] = true.into() } }
                }
                Ok(add(research(idea, version(idea, n)?), seen.clone()))
            })
        }
        "use" => {
            if found.is_none() { return Err("Nothing was found yet".into()) }
            grown(v, "Work in what RESEARCH found. Each find whose page says it and that is about this very idea is a point, by its number: one that speaks for it as well as one that speaks against it. It takes the place of the guess it shows to be right or wrong. What is not checked is only a maybe in the text, too. Say how the idea differs from what exists.", vec![], "", nothing)
        }
        // The smallest real things to do about it: one at a time, and what is under way is not lost to another.
        "try" => {
            if !idea["try"]["since"].is_null() { return Err("Something is being tried already".into()) }
            let not: Vec<&str> = std::iter::once(&idea["try"]).chain(list(&idea["try"]["more"])).map(|it| text(&it["do"])).filter(|what| !what.is_empty()).collect();
            let it = think::attempt(v, found, numbers(&idea, v), &not.join("\n"), &on)?;
            change(id, |idea| { if idea["try"]["since"].is_null() { idea["try"] = it } paid(version_mut(idea, n)?); Ok(()) })
        }
        "places" => {
            is_it(&idea)?;
            let nowhere = "No such place was found";
            if idea["try"]["looked"] == true { return Err(nowhere.into()) }
            let who = think::places(v, &idea["try"], &on)?;
            let none = who.is_empty();
            let idea = change(id, |idea| {
                if is_it(idea).is_ok() {
                    idea["try"]["looked"] = true.into();
                    if !none { idea["try"]["who"] = who.into() }
                }
                paid(version_mut(idea, n)?);
                Ok(())
            })?;
            if none { Err(nowhere.into()) } else { Ok(idea) }
        }
        // They do it, with what counts as yes and as no the way they want it: from now on nobody moves that.
        "start" => change(id, |idea| {
            is_it(idea)?;
            let it = &mut idea["try"];
            if !it["since"].is_null() { return Err("It began already".into()) }
            for key in ["yes", "no"] { if !words(key).is_empty() { it[key] = words(key).into() } }
            it["since"] = helpers::now().into();
            Ok(())
        }),
        // They do not want this one, or did not do it: the next of those that were found is there at once.
        "drop" => change(id, |idea| { is_it(idea)?; another(idea); Ok(()) }),
        "tried" => {
            let (it, said) = (&idea["try"], words("said"));
            is_it(&idea)?;
            if said.is_empty() { return Err("Write it first".into()) }
            if it["since"].is_null() { return Err("It did not begin yet".into()) }
            let news = format!("They tried something out in the real world: {}\nIt was to show whether this is right: {}\nBefore it began they set what would mean yes: {}\nand what would mean no: {}\nWhat came of it, in their words: {said}",
                text(&it["do"]), text(&it["about"]), text(&it["yes"]), text(&it["no"]));
            grown(v, &news, vec![json!({ "asked": it["do"], "said": said, "tried": true, "about": it["about"], "yes": it["yes"], "no": it["no"] })], "", &|idea| if is_it(idea).is_ok() { leave(idea) })
        }
        "count" => {
            let raw = think::count(v, found, numbers(&idea, v), &on)?;
            // What they set stays, meanwhile too.
            puts("numbers", &|idea| { let v = version(idea, n)?; idea::count(&raw, v, found, numbers(idea, v)) })
        }
        "dig" => {
            let (sum, none) = (numbers(&idea, v).ok_or("Nothing is counted yet")?, "No page says anything of them");
            // The web says the same a minute later.
            if sum["looked"] == true { return Err(none.into()) }
            let seen = think::dig(v, sum, &on)?;
            let idea = puts("numbers", &|idea| {
                let mut sum = numbers(idea, version(idea, n)?).cloned().ok_or("Nothing is counted yet")?;
                sum["looked"] = true.into();
                // What they said of one meanwhile stays, and so does a page that shows it.
                for f in &seen { for one in each_mut(&mut sum).filter(|one| one["name"] == f["q"] && one["basis"] == "guess" && one["quote"].is_null()) { idea::show(one, f) } }
                Ok(sum)
            })?;
            if seen.is_empty() { Err(none.into()) } else { Ok(idea) }
        }
        "number" => change(id, |idea| {
            let sum = numbers(idea, version(idea, n)?).cloned().ok_or("Nothing is counted yet")?;
            idea::say(version_mut(idea, n)?, sum, body["name"].as_str().unwrap_or(""), &body["low"], &body["high"])
        }),
        "brief" => {
            let raw = think::brief(v, found, numbers(&idea, v), brief(&idea, v), &on)?;
            puts("brief", &|idea| {
                let made = briefed(&raw, brief(idea, version(idea, n)?))?;
                if let Some(v) = version_mut(idea, n)?.as_object_mut() { v.shift_remove("ruled"); }
                Ok(made)
            })
        }
        "copy" => {
            let raw = think::copy(v, found, &on)?;
            puts("copy", &|idea| copied(version_mut(idea, n)?, &raw))
        }
        "now" => {
            let (signs, made) = think::lately(v, &on)?;
            puts("now", &|idea| { dated(version_mut(idea, n)?, &signs)?; Ok(made.clone()) })
        }
        "line" => change(id, |idea| {
            let all = brief(idea, version(idea, n)?).to_vec();
            idea::rule(version_mut(idea, n)?, all, body["text"].as_str().unwrap_or(""), body)
        }),
        "confirm" => change(id, |idea| confirm(version_mut(idea, n)?, body["n"].as_u64().unwrap_or(u64::MAX) as usize, body["text"].as_str().unwrap_or(""), body["on"] != false)),
        "go" => change(id, |idea| { idea["current"] = n.into(); Ok(()) }),
        "state" => {
            if !STATES.iter().any(|state| body["state"] == *state) { return Err("No such state".into()) }
            change(id, |idea| { idea["state"] = body["state"].clone(); Ok(()) })
        }
        "close" => change(id, |idea| {
            if let Some(open) = idea["open"].as_array_mut() { open.retain(|o| o["q"] != body["q"]) }
            Ok(())
        }),
        // The languages an export speaks. The model only says what was never said in them; none leaves all as it is.
        "translate" => {
            let told: Result<Vec<_>, String> = thread::scope(|scope| {
                let asked: Vec<_> = list(&body["out"]).iter().take(2).map(|to| scope.spawn(|| think::translate(&idea, to, gone))).collect();
                asked.into_iter().map(|one| one.join().unwrap_or(Err("Some lines were not translated".into()))).collect()
            });
            let told = told?;
            change(id, |idea| {
                idea["out"] = told.iter().map(|(lang, _)| lang.as_str()).collect();
                if !told.is_empty() && !idea["told"].is_object() { idea["told"] = json!({}) }
                for (lang, words) in told {
                    let had = &mut idea["told"][lang];
                    if let (Some(had), Value::Object(words)) = (had.as_object_mut(), words.clone()) { had.extend(words) } else { *had = words }
                }
                Ok(())
            })
        }
        "hand" => {
            let at = place(words("folder"))?;
            let (had, mut map) = (at.join("map").exists(), hand(&idea, v, &at)?);
            let kept = change(id, |idea| {
                if !had || idea["map"]["fresh"] == true { map["fresh"] = true.into() }
                (idea["state"], idea["current"], idea["map"]) = ("building".into(), n.into(), map);
                Ok(())
            });
            match &kept {
                _ if had => {}
                Ok(idea) => store::alone(idea),
                // The idea does not know of the map it just made: the next try would take that for somebody else's.
                Err(_) => { let _ = fs::remove_dir_all(at.join("map")); }
            }
            kept
        }
        // The project goes on by itself. Where it is stays known: brought in again, it is still this idea.
        "unlink" => change(id, |idea| { if let Some(map) = idea["map"].as_object_mut() { map.insert("off".into(), true.into()); } Ok(()) }),
        _ => Err("Nothing here does that".into()),
    }
}

/// Has the person choose a folder in the computer's own window, or opens nomiss on the project of an idea: null where it has no such window, or
/// no nomiss. That can be put here too.
pub fn project(body: &Value, gone: &AtomicBool) -> Result<Value, String> {
    let id = text(&body["id"]);
    let idea = if id.is_empty() { Value::Null } else { store::get(id)? };
    match text(&body["do"]) {
        "choose" => {
            let known = store::homes();
            let Some(picked) = choose(if id.is_empty() { "Which project is it?" } else { "Where is this idea built?" }, &beside(&idea, &known)?, gone)? else { return Ok(Value::Null) };
            if picked.is_empty() { return Ok(json!({ "folder": "" })) }
            if id.is_empty() { Ok(json!({ "folder": short(&place(&picked)?) })) } else { spot(&idea, &picked, &known) }
        }
        "install" => install(gone).map(|()| Value::Null),
        "open" => {
            let Some(folder) = idea["map"]["folder"].as_str() else { return Err("Nothing here does that".into()) };
            let (at, fresh) = (place(folder)?, idea["map"]["fresh"] == true);
            if !at.join("map/MAP.md").exists() { return Err(format!("No map in {folder} any more")) }
            let Some(url) = nomiss(&at, fresh)? else { return Ok(Value::Null) };
            if fresh { change(id, |idea| { if let Some(map) = idea["map"].as_object_mut() { map.shift_remove("fresh"); } Ok(()) })?; }
            Ok(json!({ "url": url }))
        }
        _ => Err("Nothing here does that".into()),
    }
}
