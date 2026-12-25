//! A noguess of its own for each test: its ideas, a home, and a stand-in for every program it may start. Nothing of it leaves that folder, and
//! no window opens on anyone's screen.
#![allow(dead_code)]
use serde_json::{Value, json};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::thread::sleep;
use std::time::{Duration, Instant};
use std::{env, fs};

/// Claude Code: it says what the test has for it, cut in the middle of a letter, and keeps what it was told. A line in another language it says
/// by naming that language before it, and it writes down which lines those were.
const CLAUDE: &str = r#"
export LC_ALL=C
printf '%s\n' "$@" > "$HERE/args"
cat > "$HERE/told.$$"
into=$(sed -n '1s/^INTO: //p' "$HERE/told.$$")
if [ "$into" ]; then
  lines=$(sed -n '/^{$/,/^}$/p' "$HERE/told.$$")
  # In one piece: others write there at the same time.
  printf '%s\n' "$(printf '%s' "$lines" | tr -d '\n')" > "$HERE/asked-$$"; cat "$HERE/asked-$$" >> "$HERE/asked"
  said=$(printf '%s' "$lines" | sed -e "s/^\( \"[0-9]*\": \"\)/\1é $into: /" -e "s/\"é $into: $(cat "$HERE/loses" 2> /dev/null)\"/\"\"/" | tr -d '\n')
  printf '{"type":"result","result":"%s"}\n' "$(printf '{"lang":"%s","lines":%s}' "$(cat "$HERE/lang" 2> /dev/null)" "$said" | sed 's/[\\"]/\\&/g')"
else
  mv "$HERE/told.$$" "$HERE/told"
  cat "$HERE/reply.1"; sleep 0.03; cat "$HERE/reply.2"
fi
"#;

/// An empty folder for a test.
pub fn folder(name: &str) -> PathBuf {
    let at = Path::new(env!("CARGO_TARGET_TMPDIR")).join(name);
    let _ = fs::remove_dir_all(&at);
    fs::create_dir_all(&at).unwrap();
    at.canonicalize().unwrap()
}

pub fn put(at: &Path, text: &str) {
    fs::create_dir_all(at.parent().unwrap()).unwrap();
    fs::write(at, text).unwrap();
}

/// The program with nothing of this computer around it: what it finds is in the folder of the test.
pub fn noguess(at: &Path, args: &[&str]) -> Command {
    let mut it = Command::new(env!("CARGO_BIN_EXE_noguess"));
    let own = [("HOME", "home"), ("PATH", "bin"), ("NOGUESS_DIR", "ideas"), ("TMPDIR", "")].map(|(name, folder)| (name, at.join(folder)));
    it.args(args).env_clear().envs(own).stdin(Stdio::null());
    it
}

/// Whether something comes true within a few seconds.
pub fn soon(is: impl Fn() -> bool) -> bool {
    let since = Instant::now();
    while !is() { if since.elapsed() > Duration::from_secs(12) { return false } sleep(Duration::from_millis(10)) }
    true
}

pub fn runs(pid: &str) -> bool {
    Command::new("/bin/kill").args(["-0", pid.trim()]).stderr(Stdio::null()).status().unwrap().success()
}

pub struct Got {
    pub code: u16,
    head: String,
    pub body: Vec<u8>,
}

impl Got {
    pub fn header(&self, name: &str) -> &str {
        self.head.lines().filter_map(|line| line.split_once(": ")).find(|(had, _)| had.eq_ignore_ascii_case(name)).map_or("", |(_, value)| value)
    }
    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }
    pub fn json(&self) -> Value {
        serde_json::from_slice(&self.body).unwrap_or_default()
    }
}

/// Asked exactly as written: with any host, and without tidying up the path.
pub fn ask(port: u16, what: &str, headers: &[(&str, &str)], body: Option<&Value>) -> Got {
    send(port, what, headers, &body.map_or(String::new(), Value::to_string), || {})
}

/// The same, with something that happens while it is still being sent.
pub fn send(port: u16, what: &str, headers: &[(&str, &str)], body: &str, meanwhile: impl FnOnce()) -> Got {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
    let mut head = format!("{what} HTTP/1.1\r\n");
    if !headers.iter().any(|(name, _)| *name == "Host") { head += &format!("Host: 127.0.0.1:{port}\r\n") }
    for (name, value) in headers { head += &format!("{name}: {value}\r\n") }
    let (start, rest) = body.split_at(body.len().min(5));
    stream.write_all(format!("{head}Content-Length: {}\r\n\r\n{start}", body.len()).as_bytes()).unwrap();
    meanwhile();
    stream.write_all(rest.as_bytes()).unwrap();
    let mut all = vec![];
    stream.read_to_end(&mut all).unwrap();
    let end = all.windows(4).position(|w| w == b"\r\n\r\n").expect("no answer");
    let head = String::from_utf8(all[..end].to_vec()).unwrap();
    Got { code: head.split(' ').nth(1).unwrap().parse().unwrap(), head, body: all[end + 4..].to_vec() }
}

pub struct Ours {
    pub at: PathBuf,
    pub port: u16,
    pub key: String,
    pub it: Child,
}

impl Drop for Ours {
    fn drop(&mut self) {
        let _ = self.it.kill();
        let _ = self.it.wait();
    }
}

impl Ours {
    pub fn new(name: &str) -> Ours {
        let at = folder(name);
        for dir in ["bin", "does", "home"] { fs::create_dir(at.join(dir)).unwrap() }
        symlink("/bin/sleep", at.join("bin/sleep")).unwrap(); // the one thing it wants of a shell
        Ours::on(at)
    }

    /// One on a folder that is there.
    pub fn on(at: PathBuf) -> Ours {
        let it = noguess(&at, &["--port", "0"]);
        Ours::by(at, it)
    }
    /// One that is started in some other way.
    pub fn by(at: PathBuf, mut it: Command) -> Ours {
        let said = fs::File::options().create(true).append(true).open(at.join("said")).unwrap();
        let mut it = it.stdout(Stdio::piped()).stderr(said).spawn().unwrap();
        let mut line = String::new();
        BufReader::new(it.stdout.take().unwrap()).read_line(&mut line).unwrap();
        let (port, key) = line.trim().strip_prefix("noguess: http://127.0.0.1:").and_then(|rest| rest.split_once("/#k=")).unwrap_or_else(|| panic!("{line}{}", fs::read_to_string(at.join("said")).unwrap()));
        let ours = Ours { port: port.parse().unwrap(), key: key.into(), it, at };
        ours.does("claude", CLAUDE);
        ours
    }

    /// Puts a program on this computer: `what` is what it does, in shell.
    pub fn does(&self, program: &str, what: &str) {
        fs::write(self.at.join("does").join(program), what).unwrap();
        let _ = symlink(Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/common/stand-in.sh"), self.at.join("bin").join(program));
    }

    pub fn home(&self, path: &str) -> PathBuf {
        self.at.join("home").join(path)
    }
    /// A file of this test, or nothing.
    pub fn read(&self, path: &str) -> String {
        fs::read_to_string(self.at.join(path)).unwrap_or_default()
    }
    /// The lines a stand-in wrote down since the last time.
    pub fn log(&self, path: &str) -> Vec<String> {
        let all = self.read(path);
        let _ = fs::remove_file(self.at.join(path));
        all.lines().map(String::from).collect()
    }

    /// What the page asks for, and what comes of it.
    pub fn ask(&self, what: &str, body: Option<Value>) -> Result<Value, String> {
        self.watch(what, body, &mut vec![])
    }
    /// The same, with what was there to see before the answer.
    pub fn watch(&self, what: &str, body: Option<Value>, ahead: &mut Vec<Value>) -> Result<Value, String> {
        let got = ask(self.port, what, &[("Authorization", &format!("Bearer {}", self.key))], body.as_ref());
        ahead.extend(got.text().lines().map(|line| serde_json::from_str::<Value>(line).unwrap()));
        let mut last = ahead.pop().unwrap();
        ahead.iter_mut().for_each(|line| *line = line["live"].take());
        match last["error"].as_str() { Some(why) => Err(why.into()), None => Ok(last["data"].take()) }
    }

    pub fn create(&self, said: &str) -> String {
        self.ask("POST /api/ideas", Some(json!({ "said": said }))).unwrap()["id"].as_str().unwrap().into()
    }
    pub fn get(&self, id: &str) -> Value {
        self.ask(&format!("GET /api/ideas/{id}"), None).unwrap()
    }
    /// Changes the file of an idea, as if it had come about in some other way.
    pub fn change(&self, id: &str, how: impl FnOnce(&mut Value)) -> Value {
        let mut idea = self.get(id);
        how(&mut idea);
        fs::write(self.at.join(format!("ideas/{id}.json")), idea.to_string()).unwrap();
        idea
    }
    pub fn act(&self, id: &str, body: Value) -> Result<Value, String> {
        self.ask(&format!("POST /api/ideas/{id}"), Some(body))
    }

    /// What Claude answers from now on: what it did before, one event to a line, and its answer.
    pub fn claude(&self, before: &[Value], answer: &str) {
        let all: Vec<u8> = before.iter().chain([&json!({ "type": "result", "result": answer })]).flat_map(|event| format!("{event}\n").into_bytes()).collect();
        let cut = all.iter().position(|byte| *byte > 127).map_or(0, |at| at + 1);
        fs::write(self.at.join("reply.1"), &all[..cut]).unwrap();
        fs::write(self.at.join("reply.2"), &all[cut..]).unwrap();
    }
    /// Has Claude do something with an idea, which it answers so.
    pub fn work(&self, id: &str, body: Value, answer: Value) -> Result<Value, String> {
        self.claude(&[], &answer.to_string());
        self.act(id, body)
    }
}

/// The values of a list by one of their names.
pub fn all<'a>(list: &'a Value, name: &str) -> Vec<&'a str> {
    list.as_array().unwrap().iter().map(|one| one[name].as_str().unwrap_or("")).collect()
}
