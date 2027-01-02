// guard.mjs のテスト。動かし方: node --test lab/g2-watch-remote/orchestrator/
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { classifyBash, cloudNewForm, decide, ledgerEntry, parseShell, recordLedger, REASONS } from './guard.mjs';

const GUARD_DIR = '/work/inv/lab/g2-watch-remote/orchestrator';

/** git の答えを作り物にした判定の文脈（status: きれいなら ''、変更があれば ' M a.txt'、リポジトリでなければ null） */
function ctx({ status = '', originHead = 'origin/main', cwd = GUARD_DIR } = {}) {
  return {
    cwd,
    home: '/home/me',
    guardDir: GUARD_DIR,
    windows: false,
    git: (_dir, args) => {
      if (args[0] === 'status') return status === null ? { ok: false, out: '' } : { ok: true, out: status };
      if (args[0] === 'symbolic-ref') return { ok: true, out: `${originHead}\n` };
      return { ok: false, out: '' };
    },
  };
}

const verdict = (command, options) => classifyBash(command, ctx(options)).verdict;
const reason = (command, options) => classifyBash(command, ctx(options)).reason;

describe('parseShell', () => {
  it('区切りとクォートをほどく', () => {
    const { commands, complex } = parseShell(`git status && gh pr list --json 'a b' | head -3; echo "x y"`);
    assert.deepEqual(
      commands.map((c) => c.words),
      [['git', 'status'], ['gh', 'pr', 'list', '--json', 'a b'], ['head', '-3'], ['echo', 'x y']],
    );
    assert.equal(complex, false);
  });

  it('$(...) の中も分解し、中身が決まらない印を付ける', () => {
    const { commands, complex } = parseShell('echo "$(rm -rf /tmp/x)"');
    assert.ok(commands.some((c) => c.words[0] === 'rm'));
    assert.equal(complex, true);
  });

  it('クォートした区切りのヒアドキュメントの中身は、コマンドとして読まない', () => {
    const { commands, complex } = parseShell("claude -p --cloud session_abc <<'EOF'\nrm を使わずに直してください\nEOF\n");
    assert.deepEqual(commands.map((c) => c.words[0]), ['claude']);
    assert.equal(complex, false);
  });

  it('書き出しの先と 2>&1 を見分ける', () => {
    const { commands } = parseShell('gh pr list 2>&1 > out.txt');
    assert.deepEqual(commands[0].redirects, [{ op: 'dup', target: '1' }, { op: '>', target: 'out.txt' }]);
  });
});

describe('承認なしで通すもの', () => {
  const cases = [
    'claude agents --json',
    'claude agents --json --all',
    'claude logs e6cf1b81-edd9-5c57-beae-b5020056bb21',
    "claude logs 'README の誤字'",
    'node status.mjs pc',
    'node /work/inv/lab/g2-watch-remote/orchestrator/status.mjs cloud',
    "node cloud-new.mjs 'README の誤字を直す' -n typo",
    "node /work/inv/lab/g2-watch-remote/orchestrator/cloud-new.mjs -n typo 'README の誤字を直す'",
    "node cloud-new.mjs --name=readme 'README を直す'",
    "claude -p '続けて、テストも足してください' --cloud session_01ABC",
    "claude -p 'x' --cloud https://claude.ai/code/session_01ABC --output-format json",
    "claude -p --cloud cse_01ABC <<'EOF'\n追加の指示\nEOF",
    "node cloud-new.mjs -C /work/other 'テストを足す'",
    'gh pr list --state open --json number,title',
    'gh pr checks 12 -R p/inventory',
    'gh pr view 12 --json title,body | head -20',
    'gh pr diff 12',
    'gh run list --limit 5',
    'gh run view 123 --log-failed',
    'gh api repos/p/inventory/pulls --jq ".[].number"',
    'gh api -X GET search/issues -f q=is:open',
    "gh api graphql -f query='query { viewer { login } }'",
    'rg -n --glob=*.ts --glob=!node_modules/x TODO .',
    'gh search prs --author @me --state open',
    'gh auth status',
    'git status --short',
    'git -C /work/other log --oneline -5',
    'git fetch origin',
    'git branch -a --sort=-committerdate',
    'git branch --show-current',
    'git remote -v',
    'git diff origin/main...HEAD --stat',
    'cat ~/.g2-orchestrator/cloud-sessions.jsonl',
    'git grep -n TODO',
    'rg -n TODO /work/other-repo/src',
    'git -C /work/other-repo status -sb',
    'ls ../../..',
    'cat < README.md',
    "jq '.env, .key' package.json",
    "date '+%Y-%m-%d'",
    'git show stash@{0}',
    "git log --format='{%h,%s}' -3",
    'cd -P /work/other-repo && ls',
    "sed -n '1,40p' README.md status.mjs",
    'sort -rn counts.txt | uniq -c',
    "node cloud-new.mjs -C /work/other-repo 'README を直す' -n 'readme'",
    'cat README.md | head -50',
    "sed -n '1,40p' README.md",
    'rg -n "process.env" src',
    'find . -name "*.md" -maxdepth 2',
    'npm view @evenrealities/even-terminal version',
    'sleep 30',
    'echo done 2>/dev/null',
  ];
  for (const command of cases) {
    it(command.split('\n')[0], () => assert.equal(verdict(command), 'allow'));
  }
});

describe('止めるもの', () => {
  const cases = [
    // 削除
    ['rm -rf build', 'delete'],
    ['FOO=1 rm x', 'delete'],
    ['timeout 5 rm x', 'delete'],
    ['echo "$(rm -rf /tmp/x)"', 'delete'],
    ['find . -name "*.log" -delete', 'delete'],
    ['git clean -fd', 'delete'],
    ['git branch -D old', 'delete'],
    ['git push origin --delete old', 'delete'],
    ['git push origin :old', 'delete'],
    ['git worktree remove ../x', 'delete'],
    ['git stash drop', 'delete'],
    ['gh repo delete p/x --yes', 'delete'],
    ['gh run delete 1', 'delete'],
    ['git restore .', 'discard'],
    ['git checkout -- README.md', 'discard'],
    ['git reset --hard origin/main', 'discard'],
    // main への push
    ['git push origin main', 'mainPush'],
    ['git push -u origin HEAD:main', 'mainPush'],
    ['git push origin feature:refs/heads/master', 'mainPush'],
    ['git push origin develop', 'mainPush', { originHead: 'origin/develop' }],
    ['git push', 'delegate'],
    ['git push origin', 'delegate'],
    ['git push origin HEAD', 'delegate'],
    ['git push https://example.com/x.git feature', 'delegate'],
    ['git push -f origin feature', 'forcePush'],
    ['git push --force-with-lease origin feature', 'forcePush'],
    ['git push origin +feature', 'forcePush'],
    ['git push --all origin', 'forcePush'],
    ['gh repo sync', 'mainPush'],
    // マージ
    ['gh pr merge 12 --squash', 'mergeForm'],
    ['gh pr merge 12 --auto', 'mergeForm'],
    ['gh pr merge 12 --match-head-commit abc1234', 'mergeForm'],
    ['gh pr merge 12 --merge --match-head-commit abc1234', 'mergeForm'],
    ['gh pr merge 12 -r --match-head-commit abc1234', 'mergeForm'],
    ['gh pr merge 12 --squash --admin --match-head-commit abc1234', 'mergeForm'],
    ['gh pr merge 12 --squash --delete-branch --match-head-commit abc1234', 'delete'],
    ['gh pr edit 12 --remove-label hold', 'hold'],
    ['gh pr edit 12 --remove-label=bug,hold', 'hold'],
    ['git merge origin/feature', 'merge'],
    ['git pull', 'merge'],
    ['gh pr review 12 --approve', 'review'],
    ['gh api -X PUT repos/p/x/pulls/12/merge', 'apiWrite'],
    ['gh api repos/p/x/issues/1/comments -f body=hi', 'apiWrite'],
    ["gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'", 'apiWrite'],
    ['gh api --input body.json repos/p/x/pulls', 'apiWrite'],
    ['gh api -X GET search/code -F q=@notes.txt', 'apiFile'],
    ['gh workflow run auto-merge.yml', 'workflow'],
    // セッションを閉じる
    ['claude stop abc', 'close'],
    ['claude rm abc', 'close'],
    ['taskkill /F /IM claude.exe', 'close'],
    ['kill 1234', 'close'],
    ['gh pr close 12', 'prClose'],
    ['sort -o README.md /dev/null', 'write'],
    ['sort -ro out.txt in.txt', 'write'],
    ['uniq in.txt out.txt', 'write'],
    ['tree -o tree.txt', 'write'],
    ['iconv -f utf-8 -t sjis -o out.txt in.txt', 'write'],
    ['rg --pre cat token', 'interp'],
    ['(rm x)', 'delete'],
    ['(env)', 'secret'],
    ["env -S 'cat /etc/passwd'", 'interp'],
    ['sort --compress-program=sh x.txt', 'interp'],
    ['rg --hostname-bin=sh x', 'interp'],
    ['jq -n env', 'secret'],
    ["jq -n '$ENV.HOME'", 'secret'],
    ["jq -n 'env.GH_TOKEN'", 'secret'],
    ['cat ~/.s?h/id_rsa', 'secret'],
    ['gh pr comment 12 -b "確認しました"', 'comment'],
    ['gh issue comment 3 --body "@someone 見てください"', 'comment'],
    // 外への送信
    ['curl -X POST https://example.com -d @x', 'send'],
    ['wget https://example.com', 'send'],
    ['ssh host', 'send'],
    ['gh gist create notes.md', 'send'],
    // お金
    ['gh codespace create', 'money'],
    ['claude ultrareview', 'money'],
    ['az vm create -n x', 'money'],
    // 秘密の情報
    ['cat ~/.g2remote/pc-token', 'secret'],
    ['cat ~/.ssh/id_ed25519', 'secret'],
    ['type ~/.even-terminal/token', 'secret'],
    ['cat /c/Users/me/.claude/.credentials.json', 'secret'],
    ['cat apps/x/.env', 'secret'],
    ['head -1 server.key', 'secret'],
    ['echo $GH_TOKEN', 'secret'],
    ['echo "${ANTHROPIC_API_KEY}"', 'secret'],
    ["claude --cloud 'x $GITHUB_TOKEN'", 'secret'],
    ["node cloud-new.mjs 'x $GITHUB_TOKEN'", 'secret'],
    ["node cloud-new.mjs -C ~/.ssh 'x'", 'secret'],
    ['gh auth token', 'secret'],
    ['gh auth status --show-token', 'secret'],
    ['printenv', 'secret'],
    ['env', 'secret'],
    ['set', 'secret'],
    ['git credential fill', 'secret'],
    ['gh secret list', 'secret'],
    ['cat < ~/.ssh/config', 'secret'],
    // 決まり
    ["gh pr create --title 'x' --body 'y'", 'delegate'],
    ["gh pr create -tdraft --body 'y'", 'delegate'],
    ["gh pr create --title -d --body 'y'", 'delegate'],
    ["gh pr create --draft=false --title x --body 'y'", 'delegate'],
    ["node cloud-new.mjs 'x'", 'cloudDirty', { status: ' M README.md\n' }],
    ["node cloud-new.mjs 'x'", 'cloudNotRepo', { status: null }],
    ["node cloud-new.mjs -C /work/other 'x'", 'cloudDirty', { status: ' M a.txt\n' }],
    ['claude --cloud session_01ABC', 'cloudNeedsPrint'],
    ['node cloud-new.mjs session_01ABC', 'cloudNeedsPrint'],
    // 新しいセッションは cloud-new.mjs で立てる（claude --cloud はインタラクティブなターミナルが要る）
    ["claude --cloud 'README の誤字を直す' -n typo", 'cloudUseScript'],
    ["cd /work/other && claude --cloud 'テストを足す'", 'cloudUseScript'],
    ["claude --cloud 'x'", 'cloudUseScript', { status: ' M README.md\n' }],
    // cloud-new.mjs は決まった形だけ（claude に別の指定を渡させない）
    ['node cloud-new.mjs', 'cloudNewForm'],
    ["node cloud-new.mjs 'a' 'b'", 'cloudNewForm'],
    ["node cloud-new.mjs --model opus 'x'", 'cloudNewForm'],
    ["node cloud-new.mjs --dangerously-skip-permissions 'x'", 'cloudNewForm'],
    ["node cloud-new.mjs -n 'x'", 'cloudNewForm'],
    ["node cloud-new.mjs 'x' -C", 'cloudNewForm'],
    // ほかの場所の同じ名前のスクリプトは動かさない
    ["node /tmp/cloud-new.mjs 'x'", 'interp'],
    ["cd /work/other && node cloud-new.mjs 'x'", 'interp'],
    ["claude -p 'ローカルで調べて'", 'claudeForm'],
    ['claude', 'claudeForm'],
    ['claude agents', 'claudeForm'],
    // claude logs の引数は、クラウドの依頼の文と違ってデータとみなさない
    ['claude logs id_rsa', 'secret'],
    // 直す作業は、セッションに任せる（オーケストレーターはコミット・push・PR を作る・変えるをしない）
    ["gh pr create --draft --title 'feat: x' --body '本文' --base main --head claude/x", 'delegate'],
    ["gh pr create -dt 'fix: x' -b '本文'", 'delegate'],
    ["gh pr edit 12 --body '- 変更点'", 'delegate'],
    ["gh pr edit 12 -t 'fix: y' -b '- x'", 'delegate'],
    ['gh pr edit 12 -R p/inventory --add-label hold', 'delegate'],
    ["gh pr create --draft --title x --body '- 変更点'", 'delegate'],
    ['gh pr ready 12', 'delegate'],
    ["gh pr edit 12 --title 'fix: y' --body 'z'", 'delegate'],
    ['git push -u origin feature/orchestrator', 'delegate'],
    ["gh pr create --draft=true --title x --body 'y'", 'delegate'],
    ['git commit -m "x"', 'delegate'],
    ['git checkout feature', 'delegate'],
    ["gh pr create --draft --title x --body-file notes.md", 'delegate'],
    ["gh pr create --draft --title x -F notes.md", 'delegate'],
    ["gh pr create -d --title x -Fnotes.md", 'delegate'],
    ["gh pr create -dFnotes.md --title x", 'delegate'],
    ["gh pr create --draft --title x --body-file=notes.md", 'delegate'],
    ["gh pr edit 12 --body-file notes.md", 'delegate'],
    ['gh pr edit 12 -Fnotes.md', 'delegate'],
    ['gh pr edit 12 --base main', 'delegate'],
    ['gh pr edit 12 --add-reviewer someone', 'delegate'],
    ["gh pr create --draft --title x --reviewer someone", 'delegate'],
    ['git push --tags origin v1', 'delegate'],
    ["gh pr create -d=false --title x --body 'y'", 'delegate'],
    ['git add README.md', 'delegate'],
    ['git switch -c feature', 'delegate'],
    ['git stash push', 'delegate'],
    ['git worktree add ../x', 'delegate'],
    ['git rebase main', 'delegate'],
    ['gh pr checkout 12', 'delegate'],
    ['gh pr update-branch 12', 'delegate'],
    ['gh pr ready 12 --undo', 'delegate'],
    ["claude --cloud 'x' --dangerously-skip-permissions", 'bypass'],
    ["claude --cloud 'x' --permission-mode bypassPermissions", 'bypass'],
    ["claude -p 'x' --allowedTools Bash", 'bypass'],
    ['claude mcp add x', 'claudeConfig'],
    // 回り道
    ["bash -c 'rm -rf x'", 'interp'],
    ["pwsh -Command 'Remove-Item x'", 'interp'],
    ["node -e 'require(\"fs\").rmSync(\"x\")'", 'interp'],
    ['node other.mjs', 'interp'],
    ['npx something', 'interp'],
    ['npm run build', 'interp'],
    ['find . -exec cat {} ;', 'interp'],
    ['$CMD -rf x', 'interp'],
    ['/bin/r[m] -rf x', 'interp'],
    ['xargs rm < list.txt', 'delete'],
    ["git -c core.pager='sh -c x' log", 'gitConfigExec'],
    // 書き出し
    ['gh pr list > prs.txt', 'write'],
    ['echo x >> notes.md', 'write'],
    ['echo x | tee notes.md', 'write'],
    ["sed -i 's/a/b/' README.md", 'write'],
    ['git log --output=log.txt', 'write'],
  ];
  for (const [command, key, options] of cases) {
    it(command, () => {
      assert.equal(verdict(command, options), 'deny');
      assert.equal(reason(command, options), REASONS[key]);
    });
  }
});

describe('いつもの承認に回すもの', () => {
  const cases = [
    'gh issue create --title x --body y',
    'grep -f/etc/passwd foo',
    'claude logs ~/notes.txt',
    'claude logs --all',
    'grep -rf~/.bash_history x',
    'cat -- /etc/passwd',
    'gh run rerun 123',
    'mkdir tmp',
    'echo "$HOME"',
    'ls -la ~/.claude/sessions',
    'grep -r oauth_token ~/.config',
    'cat ~/.s?h/*',
    "find ~ -name '*.pem'",
    'cd ~',
    'cd',
    'ls /etc',
    'git -C /home/me/other log',
    'cat ../../../../../etc/passwd',
    'date -s 2027-01-01',
    'cat ~other/notes.txt',
    'cat < /etc/passwd',
    'grep token < ~/.config/app.yml',
    'cd -P /etc && cat passwd',
    'cd -- /etc && ls',
    'cd /work/inv /etc',
    'env -C /etc cat passwd',
    "sed -n '1,40p' -e 'w out.txt' README.md",
    "sed -n '1,40p' README.md -f script.sed",
    "sed -n '1,40p;w out.txt' README.md",
    "GIT_EXTERNAL_DIFF='sh -c x' git diff",
    'CDPATH=/etc cd x',
    'env PAGER=less git log',
    'git grep -Ovim foo',
    'date -f /etc/passwd',
    'cat ""{/etc/passwd,/etc/hosts}',
    'grep -r KEY= ..',
    'grep -rn TODO .',
    'grep --recursive KEY .',
    'rg --hidden KEY',
    'rg -uu KEY',
    'rg -. KEY',
    'cat ../*/.s*',
    'cat .s*',
    'git grep --untracked --no-exclude-standard KEY',
    "cat ''{/etc/passwd,x}",
    'cat x{/../../../../etc/passwd,}',
    'ls ""{a..c}',
    'date --file=/etc/passwd',
    'cd ~other',
  ];
  for (const command of cases) {
    it(command, () => assert.equal(verdict(command), 'unknown'));
  }
});

describe('読んでよい場所（Windows）', { skip: process.platform !== 'win32' }, () => {
  const win = {
    cwd: 'C:/work/inv/.claude/worktrees/orchestrator/lab/g2-watch-remote/orchestrator',
    home: 'C:/Users/me',
    guardDir: 'C:/work/inv/.claude/worktrees/orchestrator/lab/g2-watch-remote/orchestrator',
    windows: true,
    git: () => ({ ok: true, out: '' }),
  };
  const cases = [
    ['git -C /c/work/other-repo status -sb', 'allow'],
    ['cat C:/WORK/inv/README.md', 'allow'],
    ['cat ~/.g2-orchestrator/cloud-sessions.jsonl', 'allow'],
    ['grep -r oauth_token /c/Users/me/.config', 'unknown'],
    ['ls /c/Users/me', 'unknown'],
    ['cd /c/Users/me && cat notes.txt', 'unknown'],
    ['cat ~\\notes.txt', 'unknown'],
  ];
  for (const [command, expected] of cases) {
    it(command, () => assert.equal(classifyBash(command, { ...win }).verdict, expected));
  }
});

describe('PR のマージ（その場で様子を確かめる）', () => {
  const head = 'abc1234def5678abc1234def5678abc1234def56';
  const ready = () => ({
    state: 'OPEN',
    isDraft: false,
    labels: [],
    headRefOid: head,
    mergeable: 'MERGEABLE',
    changedFiles: 1,
    files: [{ path: 'src/app.ts' }],
    statusCheckRollup: [
      { __typename: 'CheckRun', name: 'check', status: 'COMPLETED', conclusion: 'SUCCESS' },
      { __typename: 'CheckRun', name: 'AI レビュー', status: 'COMPLETED', conclusion: 'SKIPPED' },
      { __typename: 'StatusContext', context: 'ci/x', state: 'SUCCESS' },
    ],
    reviews: [
      { author: { login: 'github-actions' }, state: 'CHANGES_REQUESTED', commit: { oid: 'old' } },
      { author: { login: 'github-actions' }, state: 'APPROVED', commit: { oid: head } },
    ],
  });
  const withPr = (pr, calls = [], { autoMerge = false, apiErr = 'gh: Not Found (HTTP 404)' } = {}) => ({
    ...ctx(),
    gh: (args, where) => {
      calls.push({ args, where });
      if (args[0] === 'api') return autoMerge ? { ok: true, out: '', err: '' } : { ok: false, out: '', err: apiErr };
      return pr === null ? { ok: false, out: '' } : { ok: true, out: JSON.stringify(pr) };
    },
  });
  const command = 'gh pr merge 12 --squash --match-head-commit abc1234';
  const check = (pr) => classifyBash(command, withPr(pr));

  it('CI が通り、いまのコミットが承認されていれば通す', () => {
    const calls = [];
    assert.equal(classifyBash('gh pr merge 12 -R p/other --squash --match-head-commit abc1234', withPr(ready(), calls)).verdict, 'allow');
    assert.deepEqual(calls[0].args.slice(0, 5), ['pr', 'view', '12', '-R', 'p/other']);
    assert.equal(calls[1].where.repo, 'p/other');
  });
  it('短い -s でも squash として通す', () => {
    assert.equal(classifyBash('gh pr merge 12 -s --match-head-commit abc1234', withPr(ready())).verdict, 'allow');
  });
  it('cd で移ったあとは、移った先のリポジトリで読む', () => {
    const calls = [];
    classifyBash(`cd /work/other-repo && ${command}`, withPr(ready(), calls));
    // Windows で動かすと、ドライブ名の付いた形になる
    assert.equal(calls[0].where.cwd.replace(/\\/g, '/').replace(/^[A-Za-z]:/, ''), '/work/other-repo');
  });
  it('自動のマージがあるリポジトリでは止める', () => {
    const result = classifyBash(command, withPr(ready(), [], { autoMerge: true }));
    assert.equal(result.verdict, 'deny');
    assert.ok(result.reason.includes('自動でマージ'), result.reason);
  });
  it('自動のマージがあるか確かめられないとき（つながらない・回数の制限）は止める', () => {
    for (const apiErr of ['error connecting to api.github.com', 'gh: API rate limit exceeded (HTTP 403)', '']) {
      const result = classifyBash(command, withPr(ready(), [], { apiErr }));
      assert.equal(result.verdict, 'deny', apiErr);
      assert.ok(result.reason.includes('確かめられませんでした'), result.reason);
    }
  });
  const cases = [
    ['ドラフト', (pr) => ({ ...pr, isDraft: true }), 'ドラフトです'],
    ['hold', (pr) => ({ ...pr, labels: [{ name: 'hold' }] }), 'hold'],
    ['閉じている', (pr) => ({ ...pr, state: 'MERGED' }), '開いていません'],
    ['SHA が違う', (pr) => ({ ...pr, headRefOid: 'fff0000' }), 'SHA'],
    ['コンフリクトしている', (pr) => ({ ...pr, mergeable: 'CONFLICTING' }), 'コンフリクト'],
    ['CI が失敗', (pr) => ({ ...pr, statusCheckRollup: [{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'FAILURE' }] }), 'CI'],
    ['CI が途中', (pr) => ({ ...pr, statusCheckRollup: [{ __typename: 'CheckRun', status: 'IN_PROGRESS', conclusion: '' }] }), 'CI'],
    ['CI がない', (pr) => ({ ...pr, statusCheckRollup: [] }), 'CI の結果'],
    ['状態の CI が失敗', (pr) => ({ ...pr, statusCheckRollup: [{ __typename: 'StatusContext', state: 'PENDING' }] }), 'CI'],
    ['承認が前のコミット', (pr) => ({ ...pr, reviews: [{ author: { login: 'a' }, state: 'APPROVED', commit: { oid: 'old' } }] }), '承認'],
    ['承認がない', (pr) => ({ ...pr, reviews: [] }), '承認'],
    ['直してほしいが最後', (pr) => ({ ...pr, reviews: [...pr.reviews, { author: { login: 'github-actions' }, state: 'CHANGES_REQUESTED', commit: { oid: head } }] }), '直してほしい'],
    ['.github を変える', (pr) => ({ ...pr, changedFiles: 2, files: [...pr.files, { path: '.github/workflows/x.yml' }] }), '.github/'],
    ['ファイルの一覧が途中まで', (pr) => ({ ...pr, changedFiles: 200 }), '全部は'],
    ['ほかの人の直してほしいが残る', (pr) => ({ ...pr, reviews: [...pr.reviews, { author: { login: 'b' }, state: 'CHANGES_REQUESTED', commit: { oid: 'old' } }] }), '直してほしい'],
  ];
  for (const [name, change, word] of cases) {
    it(`${name}なら止める`, () => {
      const result = check(change(ready()));
      assert.equal(result.verdict, 'deny');
      assert.ok(result.reason.startsWith(REASONS.mergeNotReady) && result.reason.includes(word), result.reason);
    });
  }
  it('コメントだけのレビューは、承認を消さない', () => {
    const pr = ready();
    pr.reviews.push({ author: { login: 'github-actions' }, state: 'COMMENTED', commit: { oid: head } });
    assert.equal(check(pr).verdict, 'allow');
  });
  it('PR の様子を読めなければ止める', () => {
    assert.equal(check(null).verdict, 'deny');
  });
});

describe('依頼の文はパスとして見ない', () => {
  it('「.env の読み込み」を頼む文は止めない', () => {
    assert.equal(verdict("node cloud-new.mjs '.env の読み込みを直して、~/.ssh の説明も書く'"), 'allow');
    assert.equal(verdict("node cloud-new.mjs -n '.env の直し' 'x'"), 'allow');
  });
  it('読んでよい場所の外のフォルダーで立てるときは、いつもの承認', () => {
    assert.equal(verdict("node cloud-new.mjs -C /elsewhere/repo 'x'"), 'unknown');
  });
  it('issue の本文の中の語は、秘密の読み取りとしては止めない（いつもの承認）', () => {
    assert.equal(verdict("gh issue create --title 'fix: .env の例' --body 'server.key を読まないようにした'"), 'unknown');
  });
});

describe('decide（ツールごと）', () => {
  it('PowerShell は使わない', () => {
    assert.equal(decide({ tool_name: 'PowerShell', tool_input: { command: 'Get-ChildItem' } }).verdict, 'deny');
  });
  it('秘密の情報のファイルは Read・Grep・Glob でも読まない', () => {
    assert.equal(decide({ tool_name: 'Read', tool_input: { file_path: '/home/me/.g2remote/pc-token' } }).verdict, 'deny');
    assert.equal(decide({ tool_name: 'Grep', tool_input: { pattern: 'x', path: '/home/me/.ssh' } }).verdict, 'deny');
    assert.equal(decide({ tool_name: 'Glob', tool_input: { pattern: '**/.env' } }).verdict, 'deny');
    assert.equal(decide({ tool_name: 'Read', tool_input: { file_path: '/work/inv/README.md' } }).verdict, 'unknown');
  });
});

describe('クラウドのセッションの記録', () => {
  it('立てたときの ID と URL を残す', () => {
    const entry = ledgerEntry(
      {
        tool_name: 'Bash',
        cwd: '/work/inv',
        tool_input: { command: "claude --cloud 'README の誤字を直す' -n typo" },
        tool_response: { stdout: 'Created cloud session: session_01XYZ\nView: https://claude.ai/code/session_01XYZ?from=cli\n', stderr: '' },
      },
      new Date('2027-01-02T00:00:00Z'),
    );
    assert.deepEqual(entry, {
      at: '2027-01-02T00:00:00.000Z',
      kind: 'create',
      sessionId: 'session_01XYZ',
      url: 'https://claude.ai/code/session_01XYZ?from=cli',
      name: 'typo',
      text: 'README の誤字を直す',
      repo: 'inv',
      ok: true,
    });
  });

  it('指示を足したときは、送り先の ID を残す（JSON の答え）', () => {
    const entry = ledgerEntry({
      tool_name: 'Bash',
      cwd: '/work/inv',
      tool_input: { command: "claude -p 'テストも足して' --cloud session_01XYZ --output-format json" },
      tool_response: { stdout: '{"ok":true,"session_id":"session_01XYZ","url":"https://claude.ai/code/session_01XYZ"}', stderr: '' },
    });
    assert.equal(entry.kind, 'send');
    assert.equal(entry.sessionId, 'session_01XYZ');
    assert.equal(entry.ok, true);
  });

  it('送れなかったときは ok を false にする', () => {
    const entry = ledgerEntry({
      tool_name: 'Bash',
      cwd: '/work/inv',
      tool_input: { command: "claude -p 'x' --cloud session_01XYZ --output-format json" },
      tool_response: { stdout: '{"ok":false,"session_id":"session_01XYZ","error":"archived"}', stderr: '' },
    });
    assert.equal(entry.ok, false);
  });

  it('cd -P で移ったときも、移った先のリポジトリの名前を残す', () => {
    const entry = ledgerEntry({
      tool_name: 'Bash',
      cwd: '/work/inv',
      tool_input: { command: "cd -P /work/other-repo && claude --cloud 'テストを足す'" },
      tool_response: { stdout: 'session_01B', stderr: '' },
    });
    assert.equal(entry.repo, 'other-repo');
  });

  it('cloud-new.mjs で立てたときは、JSON の ID・URL・リポジトリの名前を残す', () => {
    const entry = ledgerEntry(
      {
        tool_name: 'Bash',
        cwd: '/work/inv/lab/g2-watch-remote/orchestrator',
        tool_input: { command: "node cloud-new.mjs -C /work/other-repo -n typo 'README の誤字を直す'" },
        tool_response: {
          stdout: '{"ok":true,"session_id":"session_01XYZ","url":"https://claude.ai/code/session_01XYZ","name":"typo","repo":"other"}\n',
          stderr: '',
        },
      },
      new Date('2027-01-02T00:00:00Z'),
    );
    assert.deepEqual(entry, {
      at: '2027-01-02T00:00:00.000Z',
      kind: 'create',
      sessionId: 'session_01XYZ',
      url: 'https://claude.ai/code/session_01XYZ',
      name: 'typo',
      text: 'README の誤字を直す',
      repo: 'other',
      ok: true,
    });
  });

  it('cloud-new.mjs で立てられなかったときは ok を false にする', () => {
    const entry = ledgerEntry({
      tool_name: 'Bash',
      cwd: '/work/other-repo',
      tool_input: { command: "node cloud-new.mjs 'x'" },
      tool_response: { stdout: '{"ok":false,"error":"HEAD のコミットが push されていません。"}\n', stderr: '' },
    });
    assert.equal(entry.ok, false);
    assert.equal(entry.sessionId, null);
    assert.equal(entry.repo, 'other-repo');
  });

  it('cloud-new.mjs の形を読む', () => {
    assert.deepEqual(cloudNewForm(['node', 'cloud-new.mjs', '-n', 'a', '依頼']), {
      kind: 'create', script: 'cloud-new.mjs', dir: null, name: 'a', task: '依頼', taskIndex: 4, nameIndex: 3,
    });
    assert.equal(cloudNewForm(['node', 'status.mjs', 'pc']), null);
    assert.deepEqual(cloudNewForm(['node', 'cloud-new.mjs', '--verbose', 'x']), { bad: true });
  });

  it('ほかのコマンドは記録しない', () => {
    assert.equal(ledgerEntry({ tool_name: 'Bash', tool_input: { command: 'gh pr list' }, tool_response: {} }), null);
  });

  it('ファイルに 1 行ずつ足す', () => {
    const home = mkdtempSync(join(tmpdir(), 'g2-orch-'));
    const input = {
      tool_name: 'Bash',
      cwd: '/work/inv',
      tool_input: { command: "claude --cloud 'a'" },
      tool_response: { stdout: 'session_01A', stderr: '' },
    };
    recordLedger(input, { G2_ORCH_HOME: home });
    recordLedger(input, { G2_ORCH_HOME: home });
    const lines = readFileSync(join(home, 'cloud-sessions.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 2);
    assert.equal(JSON.parse(lines[0]).sessionId, 'session_01A');
  });
});
