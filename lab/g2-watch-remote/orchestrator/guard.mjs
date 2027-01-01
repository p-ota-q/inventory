#!/usr/bin/env node
/**
 * オーケストレーターのフック（PreToolUse・PostToolUse）。このフォルダーの .claude/settings.json から呼ぶ。
 *
 * PreToolUse（Bash・PowerShell・Read・Grep・Glob）:
 *   - 止めること（自分で直すこと・削除・main への push・条件のそろわないマージ・セッションを閉じる・外への送信・
 *     お金が動くこと・秘密の情報を読むこと）は拒否する。承認の画面を出さないので、リングのタップの打ち間違いでも通らない。
 *     直すこと（コミット・push・PR を作る・変える）は、セッションに任せるよう理由に書く
 *   - 読むだけの操作と、オーケストレーターの仕事（クラウドのセッションを立てる・指示を足す・条件がそろった PR のマージ）は、
 *     承認なしで通す（承認の画面が出ると、G2 か Watch から答えるまで止まるため、途中の承認を減らす）
 *   - クラウドのセッションは、このフォルダーの cloud-new.mjs で立てる（claude --cloud '<依頼>' は
 *     インタラクティブなターミナルが要り、Bash からは止まるため、直接は打たせない）
 *   - どちらとも決められないものは、何も返さない（いつもの承認の画面になる）
 *   コマンドは、シェルの区切り（&& ; | など）とクォートをほどいてから 1 つずつ見る。
 *   $(...)・$変数・ヒアドキュメントがあるものは、中身が決まらないので通さない（止めるものは中まで見て止める）
 *
 * PostToolUse（Bash）:
 *   - cloud-new.mjs で立てた・claude -p ... --cloud で指示を足したクラウドのセッションを、
 *     ~/.g2-orchestrator/cloud-sessions.jsonl に書き足す（CLI にはクラウドのセッションの一覧がないため）
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD_DIR = dirname(fileURLToPath(import.meta.url));

export const REASONS = {
  delete: '削除は止めています。',
  discard: '作業中の変更を消す操作は止めています。',
  mainPush: 'main への push は止めています。',
  forcePush: '強制の push と、まとめての push は止めています。',
  merge: '手元での git merge・git pull は止めています。main には PR を通して入れてください。',
  mergeForm: 'PR のマージは「gh pr merge <番号> --squash --match-head-commit <SHA>」の形だけにしています（--merge・--rebase・--admin・--auto・ブランチの削除は使いません）。',
  mergeNotReady: 'この PR は、オーケストレーターからはマージできません: ',
  hold: 'hold のラベルは、持ち主が外します。',
  review: 'PR のレビューの投稿は止めています（承認で自動のマージが動くため）。',
  workflow: 'ワークフローを手で動かす操作は止めています（自動のマージや公開が動くため）。',
  close: 'セッションやプロセスを閉じる操作は止めています。',
  prClose: 'PR や issue を閉じる・消す操作は止めています。',
  send: '外への送信は止めています。読むだけなら WebFetch を使ってください。',
  money: 'お金が動く（課金の）操作は止めています。',
  secret: '秘密の情報（鍵・トークン・認証の設定・環境変数）の読み取りは止めています。',
  write: 'ファイルへの書き出しは止めています。オーケストレーターはファイルを書きません。直す作業はセッションに任せてください。',
  interp: 'ほかのシェルやスクリプトを通した実行は止めています（止めている操作を回り道しないため）。',
  delegate:
    'オーケストレーターは、自分では直しません（コミット・push・ブランチの切り替え・PR を作る・Ready for review・PR の書き換え）。直す作業は、cloud-new.mjs で立てたクラウドのセッションに任せてください。',
  cloudDirty:
    'このフォルダーには、コミットしていない変更があります。Windows の claude --cloud は変更ごと上げることがあるので、きれいなフォルダーで立ててください。',
  cloudNotRepo: 'クラウドのセッションは、git のリポジトリの中で立ててください。',
  cloudUseScript:
    "新しいクラウドのセッションは「node cloud-new.mjs '<依頼>' -n '<名前>'」で立てます（claude --cloud はインタラクティブなターミナルが要り、Bash からは止まるため）。",
  cloudNewForm: "cloud-new.mjs は「node cloud-new.mjs [-C <フォルダー>] [-n <名前>] '<依頼>'」の形だけ使えます。",
  cloudNeedsPrint: "指示を足すときは「claude -p '…' --cloud <セッションの ID>」の形にします。",
  claudeForm: "claude は「agents --json」「logs <ID>」「-p '…' --cloud <ID>」の形だけ使えます。新しいセッションは cloud-new.mjs で立てます。",
  claudeConfig: 'Claude Code の設定を変える操作は止めています。',
  bypass: '権限の確認を外す指定や、権限を足す指定は止めています。',
  powershell: 'オーケストレーターでは PowerShell を使いません。Bash で書いてください。',
  account: 'アカウントの設定を変える操作は止めています。',
  extension: '拡張やエイリアスを入れる・動かす操作は止めています。',
  gitConfigExec: 'git -c で外のコマンドを動かす設定は止めています。',
  apiWrite: 'gh api での書き込みは止めています（マージ・削除・送信を回り道しないため）。',
  apiFile: 'ファイルの中身を送る書き方（@ファイル）は止めています。',
  publish: '公開や配布をする操作は止めています。',
  comment: 'PR や issue へのコメントの投稿は止めています（外へのメッセージになるため）。',
};

// ───────────────────────── シェルの分解 ─────────────────────────

/**
 * Bash のコマンドを、区切り（&& || ; | & 改行）ごとのコマンドに分ける。
 * 返す commands は { words, redirects }。words はクォートをほどいた語。
 * complex は、実行するまで中身が決まらないもの（$変数・$(...)・`...`・<(...)・クォートしていないヒアドキュメント・
 * 括弧のまとまり）があったか。$(...) などの中身も分解して commands に入れる（止めるものを中まで見るため）
 */
export function parseShell(src) {
  const commands = [];
  let complex = false;
  let words = [];
  let redirects = [];
  let word = null;
  // 語の中のクォートしていない { （""{/etc/passwd,x} のような、{…,…}・{a..b} の展開を見つけるため）
  let braceOpen = false;
  let pendingRedirect = null;
  const heredocs = [];
  let i = 0;
  const n = src.length;

  const add = (text) => {
    word = (word ?? '') + text;
  };
  const endWord = () => {
    braceOpen = false;
    if (word === null) return;
    if (pendingRedirect) {
      redirects.push({ op: pendingRedirect, target: word });
      pendingRedirect = null;
    } else {
      words.push(word);
    }
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (pendingRedirect) {
      redirects.push({ op: pendingRedirect, target: '' });
      pendingRedirect = null;
      complex = true;
    }
    if (words.length || redirects.length) commands.push({ words, redirects });
    words = [];
    redirects = [];
  };
  /** $( … ) や ` … ` の中身を取り出して分解し、終わりの位置を返す */
  const substitution = (start, open) => {
    let depth = 1;
    let j = start;
    if (open === '`') {
      while (j < n && src[j] !== '`') j += src[j] === '\\' ? 2 : 1;
    } else {
      let quote = null;
      while (j < n && depth > 0) {
        const ch = src[j];
        if (quote) {
          if (ch === quote) quote = null;
          else if (ch === '\\' && quote === '"') j++;
        } else if (ch === "'" || ch === '"') quote = ch;
        else if (ch === '\\') j++;
        else if (ch === '(') depth++;
        else if (ch === ')') depth--;
        if (depth > 0) j++;
      }
    }
    const inner = parseShell(src.slice(start, Math.min(j, n)));
    commands.push(...inner.commands);
    complex = true;
    return Math.min(j + 1, n);
  };
  /** 改行のあと、ヒアドキュメントの中身を飛ばす */
  const skipHeredocs = () => {
    while (heredocs.length) {
      const { delim, strip } = heredocs.shift();
      while (i < n) {
        const end = src.indexOf('\n', i);
        const line = src.slice(i, end < 0 ? n : end);
        i = end < 0 ? n : end + 1;
        if ((strip ? line.replace(/^\t+/, '') : line) === delim) break;
      }
    }
  };

  while (i < n) {
    const c = src[i];
    if (c === '\\') {
      if (src[i + 1] === '\n') {
        i += 2;
        continue;
      }
      add(src[i + 1] ?? '');
      i += 2;
      continue;
    }
    if (c === "'") {
      const j = src.indexOf("'", i + 1);
      if (j < 0) {
        complex = true;
        add(src.slice(i + 1));
        i = n;
      } else {
        add(src.slice(i + 1, j));
        i = j + 1;
      }
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let buf = '';
      while (j < n && src[j] !== '"') {
        const ch = src[j];
        if (ch === '\\' && j + 1 < n && '$`"\\\n'.includes(src[j + 1])) {
          buf += src[j + 1];
          j += 2;
          continue;
        }
        if (ch === '$' && src[j + 1] === '(') {
          j = substitution(j + 2, '(');
          buf += '$(…)';
          continue;
        }
        if (ch === '`') {
          j = substitution(j + 1, '`');
          buf += '`…`';
          continue;
        }
        if (ch === '$' && /[A-Za-z_{@*#?!$0-9-]/.test(src[j + 1] ?? '')) complex = true;
        buf += ch;
        j++;
      }
      if (j >= n) complex = true;
      add(buf);
      i = j + 1;
      continue;
    }
    if (c === '$' && src[i + 1] === '(') {
      i = substitution(i + 2, '(');
      add('$(…)');
      continue;
    }
    if (c === '`') {
      i = substitution(i + 1, '`');
      add('`…`');
      continue;
    }
    if (c === '$' && /[A-Za-z_{@*#?!$0-9'"-]/.test(src[i + 1] ?? '')) {
      complex = true;
      add(c);
      i++;
      continue;
    }
    if (c === '#' && word === null) {
      const j = src.indexOf('\n', i);
      i = j < 0 ? n : j;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') {
      endWord();
      i++;
      continue;
    }
    if (c === '\n') {
      endCommand();
      i++;
      skipHeredocs();
      continue;
    }
    if (c === ';') {
      endCommand();
      i += src[i + 1] === ';' ? 2 : 1;
      continue;
    }
    if (c === '&') {
      if (src[i + 1] === '&') {
        endCommand();
        i += 2;
        continue;
      }
      if (src[i + 1] === '>') {
        endWord();
        i += 2;
        if (src[i] === '>') i++;
        pendingRedirect = '>';
        continue;
      }
      endCommand();
      i++;
      continue;
    }
    if (c === '|') {
      endCommand();
      i += src[i + 1] === '|' || src[i + 1] === '&' ? 2 : 1;
      continue;
    }
    if (c === '<' || c === '>') {
      if (src[i + 1] === '(') {
        endWord();
        i = substitution(i + 2, '(');
        continue;
      }
      if (word !== null && /^\d+$/.test(word)) word = null;
      else endWord();
      if (c === '<' && src[i + 1] === '<') {
        if (src[i + 2] === '<') {
          // ヒアストリング（<<<）: 次の語はデータ
          complex = true;
          i += 3;
          pendingRedirect = '<';
          continue;
        }
        i += 2;
        const strip = src[i] === '-';
        if (strip) i++;
        while (src[i] === ' ' || src[i] === '\t') i++;
        let delim = '';
        let quoted = false;
        while (i < n && !/[\s;&|<>()]/.test(src[i])) {
          if (src[i] === "'" || src[i] === '"') {
            quoted = true;
            const q = src[i];
            const j = src.indexOf(q, i + 1);
            delim += src.slice(i + 1, j < 0 ? n : j);
            i = j < 0 ? n : j + 1;
          } else if (src[i] === '\\') {
            quoted = true;
            delim += src[i + 1] ?? '';
            i += 2;
          } else {
            delim += src[i];
            i++;
          }
        }
        if (!quoted) complex = true;
        heredocs.push({ delim, strip });
        continue;
      }
      i++;
      let op = c;
      if (c === '>' && src[i] === '>') i++;
      if (src[i] === '&') {
        i++;
        let target = '';
        while (i < n && /[0-9-]/.test(src[i])) target += src[i++];
        if (target) {
          redirects.push({ op: 'dup', target });
          continue;
        }
      } else if (c === '>' && src[i] === '|') {
        i++;
      }
      pendingRedirect = op;
      continue;
    }
    // ) は語の途中でも区切りにする（(rm) の rm を 1 語として見るため）。} は stash@{0} のように語の中で使うので、語の頭だけ
    if (c === ')' || ((c === '(' || c === '{' || c === '}') && word === null)) {
      complex = true;
      endCommand();
      i++;
      continue;
    }
    if (c === '{') braceOpen = true;
    else if (braceOpen && (c === ',' || (c === '.' && src[i + 1] === '.'))) complex = true;
    add(c);
    i++;
  }
  endCommand();
  return { commands, complex };
}

// ───────────────────────── 道のり ─────────────────────────

function isWindows(ctx) {
  return ctx.windows ?? process.platform === 'win32';
}

/** Git Bash の書き方（~・/c/...）を、この PC のパスにする */
export function nativePath(path, ctx) {
  let p = path;
  if (p === '~' || p.startsWith('~/') || (isWindows(ctx) && p.startsWith('~\\'))) p = ctx.home + p.slice(1);
  // ~<名前>/… は、ほかの人のホーム（ホームの隣のフォルダー）
  else if (/^~[^/\\]/.test(p)) p = join(dirname(resolve(ctx.home)), p.slice(1));
  if (isWindows(ctx)) {
    const m = /^\/([a-zA-Z])(\/|$)/.exec(p);
    if (m) p = `${m[1]}:/${p.slice(3)}`;
  }
  return resolve(ctx.cwd, p);
}

function samePath(a, b, ctx) {
  const norm = (p) => {
    const r = resolve(p).replace(/\\/g, '/');
    return isWindows(ctx) ? r.toLowerCase() : r;
  };
  return norm(a) === norm(b);
}

/** p が root の中（root 自身を含む）か */
function isInside(root, p, ctx) {
  const norm = (x) => {
    const r = resolve(x).replace(/\\/g, '/').replace(/\/+$/, '');
    return isWindows(ctx) ? r.toLowerCase() : r;
  };
  const r = norm(root);
  const q = norm(p);
  return q === r || q.startsWith(`${r}/`);
}

/**
 * 承認なしで読んでよい場所。
 * リポジトリの親（起動スクリプトが --add-dir で渡すフォルダー）と、クラウドのセッションの記録の置き場。
 * オーケストレーターは <リポジトリ>/.claude/worktrees/<名前>/ の中で動くので、その手前をリポジトリとみなす
 */
function readRoots(ctx) {
  if (ctx.readRoots) return ctx.readRoots;
  const dir = ctx.guardDir.replace(/\\/g, '/');
  const cut = dir.search(/\/\.claude\/worktrees\//i);
  const repoRoot = cut >= 0 ? dir.slice(0, cut) : resolve(dir, '..', '..', '..');
  const ledgerDir = process.env.G2_ORCH_HOME || join(ctx.home, '.g2-orchestrator');
  return [dirname(resolve(repoRoot)), ledgerDir];
}

/** 引数のうち、作業フォルダーの外を指しうるもの（絶対パス・~・..） */
const PATH_START = /^(~|[\\/]|[A-Za-z]:[\\/]|\.\.)/;

/** 語のうち、パスになりうる部分（--opt=<値>・-f<パス> のように付けた値も見る） */
function pathPart(word) {
  if (!word.startsWith('-')) return word;
  if (word.includes('=')) return word.slice(word.indexOf('=') + 1);
  if (word.startsWith('--')) return '';
  // -f/etc/passwd のように、短い指定のすぐあとに付けたパス
  for (let i = 2; i < word.length; i++) {
    if (PATH_START.test(word.slice(i))) return word.slice(i);
  }
  return word.slice(2);
}

function outsidePaths(words) {
  const out = [];
  for (const word of words) {
    const value = pathPart(word);
    if (/^(~|[\\/]|[A-Za-z]:)/.test(value) || /(^|[\\/])\.\.([\\/]|$)/.test(value)) out.push(value);
  }
  return out;
}

/**
 * 読むだけのコマンドを承認なしで通すのは、読んでよい場所の中だけにする。
 * ホームを丸ごと探す（grep -r token ~/.config）・パターンで秘密のファイルを当てる（cat ~/.s?h/*）のを、承認に回すため
 */
function withinReadRoots(result, words, ctx) {
  if (result.verdict !== 'allow') return result;
  // .s* のように、点で始まる名前に当たるパターンは、秘密のファイル（.env など）にも当たりうる
  if (words.some((w) => /(^|[\\/])\.[^\\/]*[*?[]/.test(pathPart(w)))) return UNKNOWN;
  const roots = readRoots(ctx);
  const inside = (p) => roots.some((root) => isInside(root, nativePath(p, ctx), ctx));
  if (!inside(ctx.cwd)) return UNKNOWN;
  return outsidePaths(words).every(inside) ? result : UNKNOWN;
}

function base(word) {
  return basename(word.replace(/\\/g, '/'))
    .toLowerCase()
    .replace(/\.(exe|cmd|bat|com|ps1)$/, '');
}

// ───────────────────────── 秘密の情報 ─────────────────────────

const SECRET_PATTERNS = [
  /\.g2remote\b/i,
  /\b(pc|widget)-token\b/i,
  /\.even-terminal\b/i,
  /(^|[\\/\s'"=])\.ssh\b/i,
  /\bid_(rsa|dsa|ecdsa|ed25519)\b/i,
  /(^|[\\/\s'"=])\.(aws|azure|kube|gnupg)\b/i,
  /\.config[\\/](gcloud|gh)\b/i,
  /github cli[\\/]/i,
  /\bhosts\.yml\b/i,
  /\.docker[\\/]config/i,
  /\.credentials\b/i,
  /\bcredentials\.json\b/i,
  /\.git-credentials\b/i,
  /(^|[\\/\s'"=])[._]netrc\b/i,
  /\.(npmrc|pypirc)\b/i,
  /\.claude\.json\b/i,
  /(^|[\\/\s'"=])\.env(\.[\w.-]+)?(?=$|[\s'"\\/;|&)])/i,
  /[\w-]\.(pem|key|p12|pfx|keystore|jks)(?=$|[\s'"\\/;|&)])/i,
  /\badbkey\b/i,
  /--show-token\b/i,
  /\/proc\/[^\s]*\/environ\b/i,
];
/** 環境変数の中身を展開する書き方（依頼の文などのデータの中でも止める） */
const EXPANSION_PATTERNS = [
  /\$\{?[A-Za-z0-9_]*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY|CREDENTIAL)[A-Za-z0-9_]*\}?/i,
  /%[A-Za-z0-9_]*(TOKEN|SECRET|PASSWORD|API_?KEY)[A-Za-z0-9_]*%/i,
];

/** パスや語が秘密の情報を指しているか */
export function mentionsSecret(text) {
  return SECRET_PATTERNS.some((pattern) => pattern.test(text)) || EXPANSION_PATTERNS.some((pattern) => pattern.test(text));
}

function expandsSecret(text) {
  return EXPANSION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * 語のうち、データ（クラウドへの依頼の文・PR の題と本文・コミットのメッセージ）の位置。
 * データは、パスの点検から外す（「.env の読み込みを直して」のような依頼を止めないため）。
 * echo の文はデータにしない（$(echo …) でパスを作って読む回り道を止めるため）
 */
function dataIndexes(words) {
  const prog = base(words[0] ?? '');
  const data = new Set();
  const valueOf = (names) => {
    for (let i = 1; i < words.length; i++) {
      const w = words[i];
      if (names.includes(w)) data.add(i + 1);
      else if (names.some((name) => name.startsWith('--') && w.startsWith(`${name}=`))) data.add(i);
    }
  };
  if (prog === 'claude') {
    // データとみなすのは、クラウドへの依頼の形（--cloud がある）のときだけ。
    // claude logs <名前> などの引数は、ふつうに点検する
    if (!words.some((w) => w === '--cloud' || w.startsWith('--cloud='))) return data;
    valueOf(['--cloud', '-n', '--name']);
    for (let i = 1; i < words.length; i++) {
      const w = words[i];
      if (!w.startsWith('-') && !data.has(i) && !['--model', '--effort', '--permission-mode', '--output-format'].includes(words[i - 1])) {
        data.add(i);
      }
    }
  } else if (prog === 'node') {
    const form = cloudNewForm(words);
    if (form && !form.bad) {
      for (const i of [form.taskIndex, form.nameIndex]) if (i !== null) data.add(i);
    }
  } else if (prog === 'gh') {
    valueOf(['--title', '-t', '--body', '-b']);
  } else if (prog === 'git') {
    valueOf(['-m', '--message']);
  }
  return data;
}

function commandTouchesSecret(words, redirects) {
  const data = dataIndexes(words);
  for (let i = 0; i < words.length; i++) {
    if (data.has(i) ? expandsSecret(words[i]) : mentionsSecret(words[i])) return true;
  }
  return redirects.some((r) => r.op !== 'dup' && mentionsSecret(r.target));
}

// ───────────────────────── 判定 ─────────────────────────

const ALLOW = { verdict: 'allow' };
const UNKNOWN = { verdict: 'unknown' };
const deny = (key) => ({ verdict: 'deny', reason: REASONS[key] });

// ファイルを読まないので、引数のパスを見なくてよいもの
const NO_FILE_PROGRAMS = new Set([
  'echo', 'printf', 'seq', 'sleep', 'true', 'false', 'test', '[', 'basename', 'dirname', 'realpath',
  'readlink', 'which', 'type', 'uname',
]);

/** 読むだけのコマンドのうち、書き出し・ほかのコマンドの実行ができる書き方 */
function classifyReadOnly(prog, args, ctx) {
  switch (prog) {
    case 'sort':
      if (hasFlag(args, '--output') || args.some((a) => /^-[A-Za-z]*o/.test(a))) return deny('write');
      if (hasFlag(args, '--compress-program')) return deny('interp');
      break;
    case 'uniq':
      if (positional(args, ['-f', '-s', '-w', '--skip-fields', '--skip-chars', '--check-chars']).length > 1) return deny('write');
      break;
    case 'tree':
      if (args.some((a) => a === '-o' || a.startsWith('-o'))) return deny('write');
      break;
    case 'iconv':
      if (hasFlag(args, '--output') || args.some((a) => a.startsWith('-o'))) return deny('write');
      break;
    case 'file':
      if (hasFlag(args, '--compile') || hasShortFlag(args, 'C')) return deny('write');
      break;
    case 'rg':
      if (hasFlag(args, '--pre', '--hostname-bin')) return deny('interp');
      // rg はふだん、隠しファイルと .gitignore で外したファイルを読まない。それを読む指定は承認に回す
      if (hasFlag(args, '--hidden', '--unrestricted', '--no-ignore', '--no-ignore-vcs', '--no-ignore-dot', '--no-ignore-files')
        || args.some((a) => /^-[A-Za-z.]*[u.]/.test(a) && !a.startsWith('--'))) {
        return UNKNOWN;
      }
      break;
    case 'grep':
    case 'egrep':
    case 'fgrep':
      // grep -r は、隠しファイルや .gitignore で外したファイル（.env など）まで読む。git grep か rg を使う
      if (hasFlag(args, '--recursive', '--dereference-recursive', '--directories') || args.some((a) => /^-[A-Za-z]*[rRd]/.test(a))) {
        return UNKNOWN;
      }
      break;
    case 'jq':
      // env・$ENV は、環境変数を全部出す
      if (args.some((a) => !a.startsWith('-') && /\$ENV\b|(^|[^\w.$])env\b/.test(a))) return deny('secret');
      break;
    case 'date':
      if (hasFlag(args, '--set') || hasShortFlag(args, 's')) return UNKNOWN;
      break;
    default:
      break;
  }
  return NO_FILE_PROGRAMS.has(prog) ? ALLOW : withinReadRoots(ALLOW, args, ctx);
}

const READ_ONLY = new Set([
  'ls', 'pwd', 'cat', 'head', 'tail', 'wc', 'grep', 'egrep', 'fgrep', 'rg', 'sort', 'uniq', 'cut', 'tr', 'jq',
  'date', 'echo', 'printf', 'basename', 'dirname', 'realpath', 'readlink', 'which', 'type', 'test', '[', 'true',
  'false', 'stat', 'file', 'du', 'df', 'tree', 'column', 'nl', 'comm', 'diff', 'cmp', 'sha256sum', 'md5sum',
  'uname', 'sleep', 'seq', 'fold', 'rev', 'iconv', 'cd',
]);
const DELETE_PROGRAMS = new Set(['rm', 'rmdir', 'del', 'erase', 'rd', 'unlink', 'shred', 'srm', 'trash', 'truncate', 'remove-item', 'ri']);
const CLOSE_PROGRAMS = new Set([
  'kill', 'taskkill', 'tskill', 'pkill', 'killall', 'stop-process', 'spps', 'shutdown', 'restart-computer',
  'stop-computer', 'logoff',
]);
const SEND_PROGRAMS = new Set([
  'curl', 'wget', 'invoke-webrequest', 'iwr', 'invoke-restmethod', 'irm', 'nc', 'ncat', 'netcat', 'telnet', 'ssh',
  'scp', 'sftp', 'rsync', 'ftp', 'tftp', 'mail', 'mailx', 'sendmail', 'mutt', 'msmtp', 'send-mailmessage',
  'bitsadmin', 'certutil', 'start-bitstransfer',
]);
const MONEY_PROGRAMS = new Set([
  'az', 'aws', 'gcloud', 'gsutil', 'bq', 'terraform', 'tofu', 'pulumi', 'cdk', 'sam', 'doctl', 'flyctl', 'fly',
  'vercel', 'netlify', 'heroku', 'firebase', 'stripe', 'wrangler', 'railway', 'supabase',
]);
const PUBLISH_PROGRAMS = new Set(['evenhub', 'twine', 'gem', 'cargo', 'docker', 'podman']);
const INTERP_PROGRAMS = new Set([
  'bash', 'sh', 'zsh', 'dash', 'ksh', 'fish', 'pwsh', 'powershell', 'cmd', 'wt', 'start', 'start-process', 'eval',
  'source', '.', 'python', 'python3', 'py', 'perl', 'ruby', 'deno', 'bun', 'npx', 'pnpm', 'yarn', 'php', 'lua',
  'osascript', 'rundll32', 'mshta', 'cscript', 'wscript', 'schtasks', 'at', 'sc', 'reg', 'regedit', 'invoke-expression',
  'iex', 'invoke-command', 'icm', 'gsudo', 'sudo', 'runas', 'make', 'awk', 'gawk', 'busybox', 'script', 'wsl',
  'alias', 'unalias', 'function', 'trap',
]);
const SECRET_PROGRAMS = new Set(['printenv', 'compgen', 'vault', 'op', 'secret-tool', 'keytool', 'gpg', 'cmdkey', 'vaultcmd']);
const WRITE_PROGRAMS = new Set(['tee', 'dd', 'set-content', 'add-content', 'out-file', 'new-item']);

function hasFlag(args, ...names) {
  return args.some((a) => names.some((name) => a === name || a.startsWith(`${name}=`)));
}

/** 短い指定のまとめ書き（-uf など）に、その字があるか */
function hasShortFlag(args, letter) {
  return args.some((a) => /^-[A-Za-z]+$/.test(a) && a.slice(1).includes(letter));
}

function positional(args, withValue = []) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') {
      out.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith('-')) {
      if (withValue.includes(a)) i++;
      continue;
    }
    out.push(a);
  }
  return out;
}

// ── git ──

const GIT_READ = new Set([
  'status', 'log', 'diff', 'show', 'rev-parse', 'ls-remote', 'describe', 'shortlog', 'blame', 'ls-files', 'ls-tree',
  'rev-list', 'merge-base', 'cat-file', 'for-each-ref', 'name-rev', 'show-ref', 'count-objects', 'whatchanged',
  'cherry', 'range-diff', 'version', 'check-ignore', 'grep',
]);
const GIT_DANGEROUS_CONFIG =
  /(pager|editor|sshcommand|hookspath|fsmonitor|askpass|textconv|external|program|command|^alias\.|proxy|helper|credential|uploadpack|receivepack|exec|gitproxy)/i;

function parseGitGlobal(args) {
  const out = { dir: null, configs: [], odd: false, sub: null, rest: [] };
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) {
    const a = args[i];
    if (a === '-C') {
      out.dir = args[i + 1] ?? '.';
      i += 2;
    } else if (a === '-c') {
      out.configs.push(args[i + 1] ?? '');
      i += 2;
    } else if (['--no-pager', '-P', '--no-optional-locks', '--literal-pathspecs', '--no-replace-objects'].includes(a)) {
      i++;
    } else if (['--version', '--help', '-v', '-h'].includes(a)) {
      out.sub = 'version';
      return out;
    } else {
      out.odd = true;
      i += ['--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env'].includes(a) ? 2 : 1;
    }
  }
  out.sub = args[i] ?? null;
  out.rest = args.slice(i + 1);
  return out;
}

function protectedBranches(dir, ctx) {
  const names = new Set(['main', 'master']);
  const head = ctx.git(dir, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']);
  if (head.ok && head.out.trim().startsWith('origin/')) names.add(head.out.trim().slice('origin/'.length));
  return names;
}

function classifyPush(rest, dir, ctx) {
  const valued = ['--repo', '--receive-pack', '--exec', '-o', '--push-option', '--signed', '--recurse-submodules'];
  if (hasFlag(rest, '--force', '--force-with-lease', '--force-if-includes') || hasShortFlag(rest, 'f')) return deny('forcePush');
  if (hasFlag(rest, '--mirror', '--all', '--branches', '--prune')) return deny('forcePush');
  if (hasFlag(rest, '--delete') || hasShortFlag(rest, 'd')) return deny('delete');
  if (hasFlag(rest, '--repo', '--receive-pack', '--exec')) return deny('delegate');
  const [remote, ...specs] = positional(rest, valued);
  if (!remote || specs.length === 0) return deny('delegate');
  if (remote !== 'origin') return deny('delegate');
  const guarded = protectedBranches(dir, ctx);
  for (const spec of specs) {
    if (spec.startsWith('+')) return deny('forcePush');
    if (spec.startsWith(':')) return deny('delete');
    if (spec.includes('*')) return deny('delegate');
    const [src, dst] = spec.includes(':') ? spec.split(':', 2) : [spec, spec];
    if (!spec.includes(':') && (src === 'HEAD' || src === '@')) return deny('delegate');
    const name = dst.replace(/^refs\/heads\//, '');
    if (guarded.has(name) || name === 'HEAD') return deny('mainPush');
  }
  if (hasFlag(rest, '--tags', '--follow-tags')) return UNKNOWN;
  return ALLOW;
}

function classifyGit(args, ctx) {
  const g = parseGitGlobal(args);
  for (const config of g.configs) if (GIT_DANGEROUS_CONFIG.test(config.split('=')[0] ?? '')) return deny('gitConfigExec');
  const dir = g.dir ? nativePath(g.dir, ctx) : ctx.cwd;
  const rest = g.rest;
  const sub = g.sub;
  let result;
  switch (sub) {
    case null:
    case 'version':
    case 'help':
      result = ALLOW;
      break;
    case 'push': {
      // main・強制・削除は、その理由で止める。それ以外の push も、セッションに任せる
      const push = classifyPush(rest, dir, ctx);
      return push.verdict === 'deny' ? push : deny('delegate');
    }
    case 'clean':
    case 'rm':
    case 'gc':
    case 'prune':
    case 'filter-branch':
    case 'filter-repo':
      return deny('delete');
    case 'restore':
      return deny('discard');
    case 'credential':
    case 'credential-manager':
    case 'credential-store':
    case 'credential-cache':
      return deny('secret');
    case 'merge':
    case 'pull':
      return deny('merge');
    case 'reset':
      if (hasFlag(rest, '--hard', '--merge', '--keep')) return deny('discard');
      result = UNKNOWN;
      break;
    case 'checkout':
      if (rest.includes('--') || rest.includes('.') || hasFlag(rest, '--force', '--discard-changes') || hasShortFlag(rest, 'f')) {
        return deny('discard');
      }
      result = UNKNOWN;
      break;
    case 'switch':
      if (hasFlag(rest, '--discard-changes', '--force') || hasShortFlag(rest, 'f')) return deny('discard');
      result = UNKNOWN;
      break;
    case 'branch': {
      if (hasFlag(rest, '--delete') || hasShortFlag(rest, 'd') || hasShortFlag(rest, 'D')) return deny('delete');
      const changes = ['-m', '-M', '-c', '-C', '--move', '--copy', '-f', '--force', '--set-upstream-to', '-u', '--unset-upstream',
        '--edit-description', '--track', '-t', '--no-track'];
      const listing = hasFlag(rest, '--list', '-l', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at');
      const names = positional(rest, ['--sort', '--format', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at']);
      result = hasFlag(rest, ...changes) || (names.length > 0 && !listing) ? UNKNOWN : ALLOW;
      break;
    }
    case 'tag':
      if (hasFlag(rest, '--delete') || hasShortFlag(rest, 'd')) return deny('delete');
      result = rest.length === 0 || hasFlag(rest, '--list', '-l') ? ALLOW : UNKNOWN;
      break;
    case 'remote':
      if (['remove', 'rm', 'prune'].includes(rest[0])) return deny('delete');
      result = rest.length === 0 || ['-v', '--verbose', 'show', 'get-url'].includes(rest[0]) ? ALLOW : UNKNOWN;
      break;
    case 'worktree':
      if (['remove', 'prune'].includes(rest[0])) return deny('delete');
      result = rest[0] === 'list' ? ALLOW : UNKNOWN;
      break;
    case 'stash':
      if (['drop', 'clear'].includes(rest[0])) return deny('delete');
      result = ['list', 'show'].includes(rest[0]) ? ALLOW : UNKNOWN;
      break;
    case 'reflog':
      if (['expire', 'delete'].includes(rest[0])) return deny('delete');
      result = ALLOW;
      break;
    case 'update-ref':
      if (hasShortFlag(rest, 'd')) return deny('delete');
      result = UNKNOWN;
      break;
    case 'symbolic-ref':
      if (hasShortFlag(rest, 'd') || hasFlag(rest, '--delete')) return deny('delete');
      result = positional(rest).length <= 1 ? ALLOW : UNKNOWN;
      break;
    case 'config': {
      const reads = ['--get', '--get-all', '--get-regexp', '--list', '-l', '--get-urlmatch'];
      const writes = ['--unset', '--unset-all', '--add', '--replace-all', '--edit', '-e', '--rename-section', '--remove-section'];
      if (hasFlag(rest, ...writes)) result = UNKNOWN;
      else if (['get', 'list'].includes(rest[0]) || hasFlag(rest, ...reads)) result = ALLOW;
      else result = positional(rest, ['--file', '-f', '--type', '--default']).length === 1 ? ALLOW : UNKNOWN;
      break;
    }
    case 'fetch': {
      if (rest.some((a) => a.startsWith('--upload-pack'))) return deny('gitConfigExec');
      const remotes = positional(rest, ['--depth', '--deepen', '--shallow-since', '--shallow-exclude', '-j', '--jobs']);
      result = remotes.some((r) => /[:@\\/]/.test(r) && !/^[\w.-]+\/[\w./-]+$/.test(r)) ? UNKNOWN : ALLOW;
      break;
    }
    default:
      if (GIT_READ.has(sub)) {
        if (rest.some((a) => a.startsWith('--output') || a === '-o')) return deny('write');
        if (rest.some((a) => a.startsWith('-O') || a === '--ext-diff' || a.startsWith('--open-files-in-pager') || a === '--no-exclude-standard')) {
          return UNKNOWN;
        }
        result = ALLOW;
      } else {
        result = UNKNOWN;
      }
  }
  // 読むだけでない操作（コミット・ブランチの切り替え・作る・書き換える）は、セッションに任せる。
  // fetch は手元の作業を変えないので、いつもの承認のまま
  if (result.verdict === 'unknown' && sub !== 'fetch') return deny('delegate');
  if (result.verdict === 'allow' && (g.configs.length || g.odd)) return UNKNOWN;
  return result;
}

// ── gh ──

function classifyGhApi(args) {
  let method = null;
  let fields = false;
  let text = '';
  let endpoint = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-X' || a === '--method') {
      method = (args[++i] ?? '').toUpperCase();
    } else if (a.startsWith('--method=')) {
      method = a.slice('--method='.length).toUpperCase();
    } else if (/^-X.+/.test(a)) {
      method = a.slice(2).toUpperCase();
    } else if (['-f', '-F', '--field', '--raw-field'].includes(a)) {
      fields = true;
      const value = args[++i] ?? '';
      if ((a === '-F' || a === '--field') && value.includes('=@')) return deny('apiFile');
      text += ` ${value}`;
    } else if (/^--(raw-)?field=/.test(a) || /^-[fF].+/.test(a)) {
      fields = true;
      if ((/^--field=/.test(a) || /^-F/.test(a)) && a.includes('=@')) return deny('apiFile');
      text += ` ${a}`;
    } else if (a === '--input' || a.startsWith('--input=')) {
      return deny('apiWrite');
    } else if (['-H', '--header', '-q', '--jq', '-t', '--template', '--cache', '-p', '--preview', '--hostname'].includes(a)) {
      i++;
    } else if (!a.startsWith('-') && endpoint === null) {
      endpoint = a;
    }
  }
  if (endpoint === 'graphql') return /\bmutation\b/i.test(text) ? deny('apiWrite') : ALLOW;
  const effective = method ?? (fields ? 'POST' : 'GET');
  return effective === 'GET' || effective === 'HEAD' ? ALLOW : deny('apiWrite');
}

/**
 * gh pr merge は、決まった形で、その場で PR の様子を確かめて、マージしてよいときだけ通す。
 * --match-head-commit で、確かめたコミットのときだけマージされるようにする（確かめたあとに push されても入らない）
 */
function classifyPrMerge(more, repo, ctx) {
  let number = null;
  let sha = null;
  let squash = false;
  for (let i = 0; i < more.length; i++) {
    const a = more[i];
    if (['--delete-branch', '-d'].includes(a)) return deny('delete');
    // main の履歴を 1 つのコミットにそろえるため、squash だけにする
    if (['--squash', '-s'].includes(a)) {
      squash = true;
      continue;
    }
    if (a === '--match-head-commit') {
      sha = more[i + 1] ?? null;
      i++;
    } else if (a.startsWith('--match-head-commit=')) {
      sha = a.slice('--match-head-commit='.length);
    } else if (/^\d+$/.test(a) && number === null) {
      number = a;
    } else {
      return deny('mergeForm');
    }
  }
  if (!squash || !number || !sha || !/^[0-9a-f]{7,40}$/i.test(sha)) return deny('mergeForm');
  const fields = 'state,isDraft,labels,headRefOid,reviews,statusCheckRollup,mergeable,files,changedFiles';
  // cd で移ったあとのコマンドもあるので、コマンドの作業フォルダーで読む
  const where = { repo, cwd: ctx.cwd };
  const view = ctx.gh(['pr', 'view', number, ...(repo ? ['-R', repo] : []), '--json', fields], where);
  let pr;
  try {
    pr = view.ok ? JSON.parse(view.out) : null;
  } catch {
    pr = null;
  }
  const notReady = (why) => ({ verdict: 'deny', reason: REASONS.mergeNotReady + why });
  if (!pr) return notReady('PR の様子を確かめられませんでした');
  if (pr.state !== 'OPEN') return notReady('開いていません');
  if (pr.isDraft) return notReady('ドラフトです');
  if ((pr.labels ?? []).some((l) => String(l.name).toLowerCase() === 'hold')) return notReady('hold が付いています');
  const head = String(pr.headRefOid ?? '').toLowerCase();
  if (!head.startsWith(sha.toLowerCase())) return notReady('いまのコミットと SHA が違います');
  if (pr.mergeable === 'CONFLICTING') return notReady('main とコンフリクトしています');
  const checks = pr.statusCheckRollup ?? [];
  if (!checks.length) return notReady('CI の結果がありません');
  // CheckRun は status と conclusion、StatusContext は state で見る
  const isStatus = (c) => c.__typename === 'StatusContext' || ('state' in c && !('conclusion' in c));
  const passed = (c) => (isStatus(c)
    ? c.state === 'SUCCESS'
    : c.status === 'COMPLETED' && ['SUCCESS', 'SKIPPED', 'NEUTRAL'].includes(c.conclusion));
  if (!checks.every(passed)) return notReady('CI が全部は通っていません');
  // 人ごとの最後のレビュー（コメントだけのものは数えない）。直してほしいが残っていれば入れない
  const latest = new Map();
  for (const review of pr.reviews ?? []) {
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) latest.set(review.author?.login ?? '', review);
  }
  const reviews = [...latest.values()];
  if (reviews.some((r) => r.state === 'CHANGES_REQUESTED')) return notReady('直してほしいというレビューが残っています');
  if (!reviews.some((r) => r.state === 'APPROVED' && String(r.commit?.oid ?? '').toLowerCase() === head)) {
    return notReady('いまのコミットが承認されていません');
  }
  // ワークフローや守りの設定（.github/）を変える PR と、自動のマージがあるリポジトリは、持ち主と自動のマージに任せる
  const files = pr.files ?? [];
  if (typeof pr.changedFiles === 'number' && files.length < pr.changedFiles) return notReady('変わったファイルを全部は確かめられません');
  if (files.some((f) => String(f.path ?? '').startsWith('.github/'))) return notReady('.github/ を変える PR は、持ち主がマージします');
  const auto = ctx.gh(['api', 'repos/{owner}/{repo}/contents/.github/workflows/auto-merge.yml', '--silent'], where);
  if (auto.ok) return notReady('このリポジトリは自動でマージされるので、それに任せます');
  // ないと分かったときだけ通す（つながらない・時間切れ・回数の制限のときは、あるかもしれないので止める）
  if (!/\(HTTP 404\)/.test(auto.err ?? '')) return notReady('自動のマージがあるか確かめられませんでした');
  return ALLOW;
}

function classifyGh(args, ctx) {
  const rest = [];
  let repo = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-R' || args[i] === '--repo') {
      repo = args[i + 1] ?? null;
      i++;
      continue;
    }
    if (args[i].startsWith('--repo=')) {
      repo = args[i].slice('--repo='.length);
      continue;
    }
    rest.push(args[i]);
  }
  const [group, sub, ...more] = rest;
  const read = (...subs) => (subs.includes(sub) ? ALLOW : UNKNOWN);
  switch (group) {
    case undefined:
    case '--version':
    case '--help':
    case 'status':
    case 'search':
      return ALLOW;
    case 'api':
      return classifyGhApi(rest.slice(1));
    case 'pr':
      switch (sub) {
        case undefined:
        case '--help':
        case 'list':
        case 'view':
        case 'diff':
        case 'checks':
        case 'status':
          return ALLOW;
        case 'comment':
          return deny('comment');
        case 'edit':
          // hold は自動のマージを止める持ち主のブレーキなので、外さない
          if (more.some((a, i) => (a === '--remove-label' && /(^|,)\s*hold\s*(,|$)/i.test(more[i + 1] ?? ''))
            || /^--remove-label=(.*,)?\s*hold\s*(,|$)/i.test(a))) {
            return deny('hold');
          }
          return deny('delegate');
        case 'merge':
          return classifyPrMerge(more, repo, ctx);
        case 'review':
          return deny('review');
        case 'close':
          return deny('prClose');
        default:
          // create・ready・checkout・update-branch・revert など、PR を作る・変える操作は、セッションに任せる
          return deny('delegate');
      }
    case 'run':
      if (sub === 'delete') return deny('delete');
      return read('list', 'view', 'watch');
    case 'workflow':
      if (['run', 'enable', 'disable'].includes(sub)) return deny('workflow');
      return read('list', 'view');
    case 'repo':
      if (['delete', 'archive', 'unarchive', 'rename'].includes(sub)) return deny('delete');
      if (sub === 'sync') return deny('mainPush');
      if (sub === 'edit' && hasFlag(more, '--visibility')) return deny('publish');
      return read('view', 'list');
    case 'issue':
      if (sub === 'delete') return deny('prClose');
      if (sub === 'comment') return deny('comment');
      return read('list', 'view', 'status');
    case 'label':
    case 'cache':
    case 'release':
    case 'project':
      if (['delete', 'delete-asset'].includes(sub)) return deny('delete');
      return read('list', 'view');
    case 'ruleset':
      return read('list', 'view', 'check');
    case 'org':
      return read('list');
    case 'gist':
      if (['create', 'new', 'edit', 'delete', 'rename', 'clone'].includes(sub)) return deny('send');
      return read('list', 'view');
    case 'extension':
    case 'ext':
    case 'extensions':
      if (sub === 'list' || sub === 'ls') return ALLOW;
      return deny('extension');
    case 'alias':
      if (sub === 'list' || sub === 'ls') return ALLOW;
      return deny('extension');
    case 'config':
      if (sub === 'get' || sub === 'list') return ALLOW;
      return deny('claudeConfig');
    case 'auth':
      if (sub === 'token' || hasFlag(more, '--show-token') || hasShortFlag(more, 't')) return deny('secret');
      if (sub === 'status') return ALLOW;
      return deny('account');
    case 'secret':
    case 'variable':
    case 'ssh-key':
    case 'gpg-key':
      return deny('secret');
    case 'codespace':
    case 'cs':
      return deny('money');
    default:
      return UNKNOWN;
  }
}

// ── claude ──

const CLAUDE_BYPASS_FLAGS = [
  '--dangerously-skip-permissions', '--allow-dangerously-skip-permissions', '--settings', '--allowedTools', '--allowed-tools',
  '--mcp-config', '--plugin-dir', '--plugin-url', '--agents', '--agent', '--add-dir', '--system-prompt', '--system-prompt-file',
  '--append-system-prompt', '--append-system-prompt-file', '--tools', '--bare', '--safe-mode', '--setting-sources',
  '--strict-mcp-config', '--permission-prompt-tool',
];
const CLAUDE_CLOUD_FLAGS = new Map([
  ['--cloud', true],
  ['-p', false],
  ['--print', false],
  ['-n', true],
  ['--name', true],
  ['--model', true],
  ['--effort', true],
  ['--permission-mode', true],
  ['--output-format', true],
  ['--verbose', false],
]);
const SESSION_ID = /^(https?:\/\/)?(claude\.ai\/code\/)?(session|cse)_[A-Za-z0-9_-]+([?#].*)?$/;

/** claude の引数を、指定と値の組に分ける（--foo=bar も分ける） */
function parseClaudeArgs(args) {
  const flags = new Map();
  const unknown = [];
  const positionals = [];
  for (let i = 0; i < args.length; i++) {
    let a = args[i];
    let value;
    if (a.startsWith('--') && a.includes('=')) {
      value = a.slice(a.indexOf('=') + 1);
      a = a.slice(0, a.indexOf('='));
    }
    if (CLAUDE_CLOUD_FLAGS.has(a)) {
      if (CLAUDE_CLOUD_FLAGS.get(a) && value === undefined) value = args[++i];
      flags.set(a, value ?? true);
    } else if (a.startsWith('-')) {
      unknown.push(a);
    } else {
      positionals.push(a);
    }
  }
  return { flags, unknown, positionals };
}

export function cloudForm(words) {
  if (base(words[0] ?? '') !== 'claude') return null;
  const { flags, unknown, positionals } = parseClaudeArgs(words.slice(1));
  if (!flags.has('--cloud') || unknown.length) return null;
  const value = flags.get('--cloud');
  const print = flags.has('-p') || flags.has('--print');
  const name = flags.get('-n') ?? flags.get('--name') ?? null;
  if (print) return { kind: 'send', sessionId: typeof value === 'string' ? value : null, text: positionals.join(' '), name };
  return { kind: 'create', task: typeof value === 'string' ? value : '', extra: positionals, name };
}

function classifyClaude(args, ctx) {
  const sub = args[0];
  if (args.some((a) => CLAUDE_BYPASS_FLAGS.some((f) => a === f || a.startsWith(`${f}=`)))) return deny('bypass');
  if (args.some((a, i) => (a === '--permission-mode' && /bypass/i.test(args[i + 1] ?? '')) || /^--permission-mode=.*bypass/i.test(a))) {
    return deny('bypass');
  }
  if (['stop', 'kill', 'rm', 'purge', 'respawn'].includes(sub)) return deny('close');
  if (sub === 'ultrareview') return deny('money');
  if (sub === 'setup-token') return deny('secret');
  if (['mcp', 'plugin', 'plugins', 'install', 'update', 'upgrade', 'import', 'accept-program', 'auto-mode', 'gateway'].includes(sub)) {
    return deny('claudeConfig');
  }
  if (sub === 'auth') return args[1] === 'status' ? ALLOW : deny('account');
  if (sub === 'agents') {
    const rest = args.slice(1);
    if (!rest.includes('--json')) return deny('claudeForm');
    const ok = positional(rest, ['--cwd']).length === 0 && rest.every((a, i) => ['--json', '--all', '--cwd'].includes(a) || rest[i - 1] === '--cwd');
    return ok ? ALLOW : UNKNOWN;
  }
  // claude logs <id|名前>。ファイルは読まないが、パスのような語は通さない
  if (sub === 'logs') return args.length === 2 && !args[1].startsWith('-') && !/[\\/]/.test(args[1]) ? ALLOW : UNKNOWN;
  if (args.length === 1 && ['--version', '-v', '--help', '-h'].includes(sub)) return ALLOW;
  const form = cloudForm(['claude', ...args]);
  if (!form) return deny('claudeForm');
  if (form.kind === 'send') {
    if (!form.sessionId || !SESSION_ID.test(form.sessionId)) return deny('claudeForm');
    return ALLOW;
  }
  if (SESSION_ID.test(form.task)) return deny('cloudNeedsPrint');
  return deny('cloudUseScript');
}

// ── cloud-new.mjs（クラウドのセッションを立てる） ──

const CLOUD_NEW = 'cloud-new.mjs';

/**
 * node cloud-new.mjs [-C <フォルダー>] [-n <名前>] '<依頼>' を読む。
 * cloud-new.mjs でなければ null、形が違えば { bad: true }。
 * taskIndex・nameIndex は、words の中の位置（データとしてパスの点検から外すため）
 */
export function cloudNewForm(words) {
  if (base(words[0] ?? '') !== 'node' || words.length < 2) return null;
  if (basename(words[1].replace(/\\/g, '/')).toLowerCase() !== CLOUD_NEW) return null;
  let dir = null;
  let name = null;
  let nameIndex = null;
  const tasks = [];
  for (let i = 2; i < words.length; i++) {
    const w = words[i];
    if (w === '-C' || w === '-n' || w === '--name') {
      if (i + 1 >= words.length || words[i + 1] === '') return { bad: true };
      if (w === '-C') dir = words[++i];
      else {
        name = words[++i];
        nameIndex = i;
      }
    } else if (w.startsWith('--name=')) {
      name = w.slice('--name='.length);
      nameIndex = i;
    } else if (w.startsWith('-')) {
      return { bad: true };
    } else {
      tasks.push(i);
    }
  }
  if (tasks.length !== 1) return { bad: true };
  const task = words[tasks[0]];
  if (!task.trim()) return { bad: true };
  return { kind: 'create', script: words[1], dir, name, task, taskIndex: tasks[0], nameIndex };
}

function classifyCloudNew(words, ctx) {
  const form = cloudNewForm(words);
  if (!form || form.bad) return deny('cloudNewForm');
  if (SESSION_ID.test(form.task.trim())) return deny('cloudNeedsPrint');
  const dir = form.dir ? nativePath(form.dir, ctx) : ctx.cwd;
  // 別のリポジトリで立てるときも、読んでよい場所（リポジトリの親）の中だけ
  if (form.dir && withinReadRoots(ALLOW, [form.dir], ctx).verdict !== 'allow') return UNKNOWN;
  const status = ctx.git(dir, ['status', '--porcelain', '--untracked-files=no']);
  if (!status.ok) return deny('cloudNotRepo');
  if (status.out.trim()) return deny('cloudDirty');
  return ALLOW;
}

// ── そのほか ──

function classifyFind(args) {
  if (args.some((a) => ['-exec', '-execdir', '-ok', '-okdir'].includes(a))) return deny('interp');
  if (args.includes('-delete')) return deny('delete');
  if (args.some((a) => /^-f(print|print0|printf|ls)$/.test(a))) return deny('write');
  return ALLOW;
}

function classifySed(args) {
  if (hasFlag(args, '--in-place') || hasShortFlag(args, 'i') || args.some((a) => /^-i/.test(a))) return deny('write');
  // 読むだけの形 sed -n '<行>p' <ファイル>… だけを通す（-e・-f があると、書き出しの w やコマンドの e を足せる）
  const [flag, script, ...files] = args;
  if (flag === '-n' && /^(\d+|\$)(,(\d+|\$))?p$/.test(script ?? '') && files.every((f) => !f.startsWith('-'))) return ALLOW;
  return UNKNOWN;
}

function classifyNpm(args) {
  return ['view', 'info', 'show', 'ls', 'list', 'outdated', 'search', '--version', '-v'].includes(args[0]) ? ALLOW : deny('interp');
}

function classifyNode(args, ctx) {
  const script = args[0];
  if (!script || script.startsWith('-')) return deny('interp');
  const path = nativePath(script, ctx);
  if (samePath(path, join(ctx.guardDir, 'status.mjs'), ctx)) return ALLOW;
  // 同じ名前でも、このフォルダーのもの（オーケストレーターの cloud-new.mjs）だけ
  if (samePath(path, join(ctx.guardDir, CLOUD_NEW), ctx)) return classifyCloudNew(['node', ...args], ctx);
  return deny('interp');
}

/** 前の環境変数の指定と、包むだけのコマンド（timeout・nohup など）を外す */
function unwrap(words) {
  const w = [...words];
  // 前に付けた環境変数（GIT_EXTERNAL_DIFF=… など、コマンドを動かせるものがある）と、env -C・-S（場所や中身を変える）
  let changesEnv = false;
  while (w.length) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) {
      changesEnv = true;
      w.shift();
      continue;
    }
    const prog = base(w[0]);
    if (['command', 'builtin', 'nohup', 'time', 'exec', 'stdbuf'].includes(prog)) {
      w.shift();
      while (w.length && w[0].startsWith('-')) w.shift();
      continue;
    }
    if (prog === 'timeout') {
      w.shift();
      while (w.length && w[0].startsWith('-')) w.splice(0, ['-s', '-k', '--signal', '--kill-after'].includes(w[0]) ? 2 : 1);
      w.shift();
      continue;
    }
    if (prog === 'nice') {
      w.shift();
      if (w[0] === '-n') w.splice(0, 2);
      else if (/^-\d+$/.test(w[0] ?? '')) w.shift();
      continue;
    }
    if (prog === 'env') {
      w.shift();
      while (w.length && (w[0].startsWith('-') || /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0]))) {
        // env -S '<コマンド>' は、文の中のコマンドを動かす（中身を見られない）
        if (['-S', '--split-string'].includes(w[0]) || w[0].startsWith('--split-string=') || /^-S./.test(w[0])) {
          return { words: w, envDump: false, changesEnv: true, split: true };
        }
        if (!['-i', '--ignore-environment', '-0', '--null', '-u', '--unset'].includes(w[0]) && !w[0].startsWith('--unset=')) changesEnv = true;
        w.splice(0, ['-u', '--unset', '-C', '--chdir'].includes(w[0]) ? 2 : 1);
      }
      if (!w.length) return { words: w, envDump: true, changesEnv };
      continue;
    }
    break;
  }
  return { words: w, envDump: false, changesEnv };
}

function classifyXargs(args, ctx) {
  const valued = ['-n', '-I', '-L', '-P', '-d', '-E', '-s', '-a', '--max-args', '--replace', '--max-procs', '--delimiter', '--arg-file'];
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) i += valued.includes(args[i]) ? 2 : 1;
  const inner = classifyCommand({ words: args.slice(i), redirects: [] }, ctx);
  return inner.verdict === 'deny' ? inner : UNKNOWN;
}

/** cd の行き先（-L・-P・-- を飛ばす）。決まらないとき（引数なし・cd -・2 つ以上）は null */
function cdTarget(args) {
  let rest = args;
  while (rest.length && /^-[LPe@]+$/.test(rest[0])) rest = rest.slice(1);
  if (rest[0] === '--') rest = rest.slice(1);
  if (rest.length !== 1 || rest[0].startsWith('-')) return null;
  return rest[0];
}

/**
 * 1 つのコマンドの判定。
 * 通すものでも、< で渡すファイルが読んでよい場所の外のときと、前に環境変数を付けたときは、承認に回す
 */
export function classifyCommand(command, ctx) {
  const result = classifyCommandCore(command, ctx);
  if (result.verdict !== 'allow') return result;
  if (unwrap(command.words).changesEnv) return UNKNOWN;
  const inputs = command.redirects.filter((r) => r.op === '<').map((r) => r.target);
  return inputs.length ? withinReadRoots(result, inputs, ctx) : result;
}

function classifyCommandCore(command, ctx) {
  for (const redirect of command.redirects) {
    if (redirect.op === '>') {
      const target = redirect.target.replace(/\\/g, '/').toLowerCase();
      if (!['/dev/null', 'nul', '/dev/stderr', '/dev/stdout'].includes(target)) return deny('write');
    }
  }
  const { words, envDump, split } = unwrap(command.words);
  if (split) return deny('interp');
  if (envDump) return deny('secret');
  if (commandTouchesSecret(words, command.redirects)) return deny('secret');
  if (!words.length) return ALLOW;
  // 変数や $(...)・パターンで決まるコマンドの名前は、何が動くか分からない
  if (/[$`*?[\]{}]/.test(words[0])) return deny('interp');
  const prog = base(words[0]);
  const args = words.slice(1);
  // 引数なしの set・export・declare は、環境変数を全部出す
  if ((prog === 'set' || prog === 'export' || prog === 'declare' || prog === 'typeset') && (args.length === 0 || args.some((a) => /^-[a-z]*[px]/.test(a)))) {
    return deny('secret');
  }
  if (prog === 'cd') {
    // 引数なし・cd - は、ホームや前のフォルダーに行く。行き先が読んでよい場所の外なら、承認に回す
    const target = cdTarget(args);
    if (target === null) return UNKNOWN;
    ctx.cwd = nativePath(target, ctx);
    return withinReadRoots(ALLOW, [], ctx);
  }
  if (DELETE_PROGRAMS.has(prog)) return deny('delete');
  if (CLOSE_PROGRAMS.has(prog)) return deny('close');
  if (SEND_PROGRAMS.has(prog)) return deny('send');
  if (MONEY_PROGRAMS.has(prog)) return deny('money');
  if (PUBLISH_PROGRAMS.has(prog)) return deny('publish');
  if (SECRET_PROGRAMS.has(prog)) return deny('secret');
  if (WRITE_PROGRAMS.has(prog)) return deny('write');
  if (INTERP_PROGRAMS.has(prog)) return deny('interp');
  switch (prog) {
    case 'git':
      return withinReadRoots(classifyGit(args, ctx), args, ctx);
    case 'gh':
      return classifyGh(args, ctx);
    case 'claude':
      return classifyClaude(args, ctx);
    case 'node':
      return classifyNode(args, ctx);
    case 'npm':
      return classifyNpm(args);
    case 'find':
      return withinReadRoots(classifyFind(args), args, ctx);
    case 'sed':
      return withinReadRoots(classifySed(args), args, ctx);
    case 'xargs':
      return classifyXargs(args, ctx);
    default:
      return READ_ONLY.has(prog) ? classifyReadOnly(prog, args, ctx) : UNKNOWN;
  }
}

function defaultGh(args, { repo = null, cwd = undefined } = {}) {
  const env = repo ? { ...process.env, GH_REPO: repo } : process.env;
  const result = spawnSync('gh', args, { encoding: 'utf8', timeout: 20_000, windowsHide: true, cwd, env });
  return { ok: result.status === 0, out: result.stdout ?? '', err: result.stderr ?? '' };
}

function defaultGit(dir, args) {
  const result = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 10_000, windowsHide: true });
  return { ok: result.status === 0, out: result.stdout ?? '' };
}

export function makeContext(cwd, overrides = {}) {
  return { cwd, home: homedir(), guardDir: GUARD_DIR, git: defaultGit, gh: defaultGh, ...overrides };
}

/** Bash のコマンド全体の判定。1 つでも止めるものがあれば止め、全部が通してよいものなら通す */
export function classifyBash(commandText, ctx) {
  const { commands, complex } = parseShell(commandText);
  let allAllowed = !complex;
  for (const command of commands) {
    const result = classifyCommand(command, ctx);
    if (result.verdict === 'deny') return result;
    if (result.verdict !== 'allow') allAllowed = false;
  }
  return allAllowed ? ALLOW : UNKNOWN;
}

/** PreToolUse の入力から判定する */
export function decide(input, overrides = {}) {
  const tool = input.tool_name;
  const toolInput = input.tool_input ?? {};
  if (tool === 'PowerShell') return deny('powershell');
  if (tool === 'Read' || tool === 'Grep' || tool === 'Glob') {
    const paths = [toolInput.file_path, toolInput.path, toolInput.glob, tool === 'Glob' ? toolInput.pattern : null];
    return paths.some((p) => typeof p === 'string' && mentionsSecret(p)) ? deny('secret') : UNKNOWN;
  }
  if (tool !== 'Bash') return UNKNOWN;
  const ctx = makeContext(input.cwd || process.cwd(), overrides);
  return classifyBash(String(toolInput.command ?? ''), ctx);
}

// ───────────────────────── クラウドのセッションの記録 ─────────────────────────

export function ledgerPath(env = process.env) {
  return join(env.G2_ORCH_HOME || join(homedir(), '.g2-orchestrator'), 'cloud-sessions.jsonl');
}

function clip(text, max) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** cloud-new.mjs・claude -p ... --cloud の結果から、記録する 1 行を作る。記録しないものは null */
export function ledgerEntry(input, now = new Date()) {
  if (input.tool_name !== 'Bash') return null;
  const { commands } = parseShell(String(input.tool_input?.command ?? ''));
  const ctx = makeContext(input.cwd || process.cwd());
  let form = null;
  for (const command of commands) {
    const { words } = unwrap(command.words);
    if (base(words[0] ?? '') === 'cd') ctx.cwd = nativePath(cdTarget(words.slice(1)) ?? '~', ctx);
    const created = cloudNewForm(words);
    if (created && !created.bad) {
      form = created;
      if (created.dir) ctx.cwd = nativePath(created.dir, ctx);
    } else {
      form = cloudForm(words) ?? form;
    }
  }
  const cwd = ctx.cwd;
  if (!form) return null;
  const response = input.tool_response;
  const output = typeof response === 'string' ? response : `${response?.stdout ?? ''}\n${response?.stderr ?? ''}`;
  let json = null;
  try {
    json = JSON.parse((response?.stdout ?? '').trim());
  } catch {
    // JSON で出していなければ、文から探す
  }
  const idMatch = /\b(session|cse)_[A-Za-z0-9_-]+/.exec(output);
  const urlMatch = /https:\/\/claude\.ai\/code\/[^\s"')]+/.exec(output);
  const sessionId = json?.session_id ?? (form.kind === 'send' ? /\b(session|cse)_[A-Za-z0-9_-]+/.exec(form.sessionId ?? '')?.[0] : null) ?? idMatch?.[0] ?? null;
  const failed = json ? json.ok === false : /\b(error|failed)\b/i.test(output) && !sessionId;
  return {
    at: now.toISOString(),
    kind: form.kind,
    sessionId,
    url: json?.url ?? urlMatch?.[0] ?? null,
    name: form.name,
    text: clip(form.kind === 'create' ? form.task : form.text, 120),
    repo: typeof json?.repo === 'string' && json.repo ? json.repo : basename(cwd),
    ok: !failed,
  };
}

export function recordLedger(input, env = process.env) {
  const entry = ledgerEntry(input);
  if (!entry) return null;
  const path = ledgerPath(env);
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify(entry)}\n`, 'utf8');
  return entry;
}

// ───────────────────────── フックとして動かす ─────────────────────────

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return;
  }
  if (input.hook_event_name === 'PostToolUse') {
    try {
      recordLedger(input);
    } catch {
      // 記録に失敗しても、作業は止めない
    }
    return;
  }
  const result = decide(input);
  if (result.verdict === 'unknown') return;
  const output = {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: result.verdict,
      permissionDecisionReason:
        result.verdict === 'deny' ? `（オーケストレーターの決まり）${result.reason}` : 'オーケストレーターの決まりで通してよい操作',
    },
  };
  process.stdout.write(JSON.stringify(output));
}

const self = fileURLToPath(import.meta.url);
const invoked = process.argv[1] ? resolve(process.argv[1]) : '';
if (process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self) main();
