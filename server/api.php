<?php
/*
 * MIB Qidiruv — umumiy baza serveri (prototip).
 * Bitta fayl: PHP 8 + MySQL (PDO). Sozlamalar ombordan tashqarida: ../mibq_secret.php
 *
 * Ma'lumot:
 *   kv  — 'base' (qidiruv ro'yxati) va 'auth' (xodimlar, rollar, sozlamalar) hujjatlari, gzip JSON
 *   ev  — jurnal yozuvlari va dalolatnomalar (faqat qo'shiladi)
 *   pw  — parol xeshlari (password_hash, bcrypt); ochiq parol saqlanmaydi
 *   tok — kirish tokenlari (SHA-256 xeshi saqlanadi), 30 kun
 * Har bir o'zgarish umumiy 'rev' raqamini oshiradi; qurilmalar /sync?since=rev bilan faqat yangisini oladi.
 */
declare(strict_types=1);
error_reporting(E_ALL); ini_set('display_errors', '0');

const ORIGINS = ['https://mibqidiruv.markazcrm.uz', 'https://appassets.androidplatform.net', 'http://localhost:8766', 'http://localhost:8767'];
const TOKEN_DAYS = 30;
const MAX_BODY = 40 * 1024 * 1024;

$o = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($o, ORIGINS, true)) { header("Access-Control-Allow-Origin: $o"); header('Vary: Origin'); }
header('Access-Control-Allow-Headers: Content-Type, X-Token, X-Dev');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Max-Age: 86400');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

function out($d, int $code = 200): never { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $e, int $code = 400, array $x = []): never { out(['ok' => false, 'e' => $e] + $x, $code); }

$cfg = null;   // sozlama fayli sayt papkasidan tashqarida: ../ yoki ../../
foreach ([dirname(__DIR__), dirname(__DIR__, 2)] as $d) if (!str_ends_with($d, 'public_html') && is_file("$d/mibq_secret.php")) { $cfg = include "$d/mibq_secret.php"; break; }
if (!is_array($cfg)) fail('config', 500);
try {
  $db = new PDO("mysql:host={$cfg['host']};dbname={$cfg['db']};charset=utf8mb4", $cfg['user'], $cfg['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
} catch (Throwable $e) { fail('db', 500); }

/* --- jadvallar (birinchi so'rovda yaratiladi) --- */
function schema(PDO $db): void {
  $db->exec("CREATE TABLE IF NOT EXISTS meta (k VARCHAR(32) PRIMARY KEY, v BIGINT NOT NULL) ENGINE=InnoDB");
  $db->exec("CREATE TABLE IF NOT EXISTS kv (k VARCHAR(16) PRIMARY KEY, rev BIGINT NOT NULL, v LONGBLOB NOT NULL, upd INT NOT NULL, by_login VARCHAR(64) NOT NULL DEFAULT '') ENGINE=InnoDB");
  $db->exec("CREATE TABLE IF NOT EXISTS ev (rev BIGINT PRIMARY KEY, kind VARCHAR(8) NOT NULL, cid VARCHAR(48) NOT NULL, login VARCHAR(64) NOT NULL, v MEDIUMTEXT NOT NULL, ts INT NOT NULL, UNIQUE KEY cid (kind, cid), KEY login (login)) ENGINE=InnoDB");
  $db->exec("CREATE TABLE IF NOT EXISTS pw (login VARCHAR(64) PRIMARY KEY, h VARCHAR(255) NOT NULL, fails INT NOT NULL DEFAULT 0) ENGINE=InnoDB");
  $db->exec("CREATE TABLE IF NOT EXISTS tok (h CHAR(64) PRIMARY KEY, login VARCHAR(64) NOT NULL, exp INT NOT NULL, dev VARCHAR(64) NOT NULL DEFAULT '', seen INT NOT NULL DEFAULT 0, KEY login (login)) ENGINE=InnoDB");
  $db->exec("INSERT IGNORE INTO meta (k, v) VALUES ('rev', 0)");
}
function nextRev(PDO $db): int { $db->exec("UPDATE meta SET v = LAST_INSERT_ID(v + 1) WHERE k = 'rev'"); return (int)$db->query("SELECT LAST_INSERT_ID()")->fetchColumn(); }
function curRev(PDO $db): int { return (int)$db->query("SELECT v FROM meta WHERE k = 'rev'")->fetchColumn(); }
function kvGet(PDO $db, string $k): ?array { $s = $db->prepare("SELECT rev, v, upd, by_login FROM kv WHERE k = ?"); $s->execute([$k]); $r = $s->fetch(); if (!$r) return null; $r['doc'] = json_decode(gzuncompress($r['v']), true); unset($r['v']); return $r; }
function kvPut(PDO $db, string $k, $doc, string $by): int {
  $rev = nextRev($db);
  $s = $db->prepare("REPLACE INTO kv (k, rev, v, upd, by_login) VALUES (?, ?, ?, ?, ?)");
  $s->execute([$k, $rev, gzcompress(json_encode($doc, JSON_UNESCAPED_UNICODE), 6), time(), $by]);
  return $rev;
}

/* --- boshlang'ich ma'lumot: ilovadagi namunaviy xodimlar va rollar --- */
function seed(PDO $db): void {
  if (kvGet($db, 'auth')) return;
  $P = ['search', 'details', 'journal_own', 'journal_all', 'base', 'users', 'roles', 'settings'];
  $auth = [
    'roles' => [
      ['id' => 'admin', 'sys' => true, 'perms' => $P],
      ['id' => 'chief', 'perms' => ['search', 'details', 'journal_all']],
      ['id' => 'officer', 'perms' => ['search', 'details', 'journal_own']],
      ['id' => 'viewer', 'perms' => ['search']],
    ],
    'users' => [
      ['id' => 1, 'login' => 'admin', 'name' => 'G‘aniyev Axrorjon Komilboy o‘g‘li', 'title' => 'Tizim administratori', 'dept' => 'Viloyat boshqarmasi', 'role' => 'admin', 'until' => '2027-12-31', 'status' => 'active', 'must' => false, 'last' => null, 'fails' => 0, 'c' => 0],
      ['id' => 2, 'login' => 'nazorat', 'name' => 'Karimova Nodira Akmalovna', 'title' => "Bo‘lim boshlig‘i", 'dept' => "Namangan sh. bo‘limi", 'role' => 'chief', 'until' => '2027-12-31', 'status' => 'active', 'must' => false, 'last' => null, 'fails' => 0, 'c' => 1],
      ['id' => 3, 'login' => 'ijrochi', 'name' => "To‘xtasinov Jasur Ilhomovich", 'title' => 'Davlat ijrochisi', 'dept' => "Namangan sh. bo‘limi", 'role' => 'officer', 'until' => '2027-06-30', 'status' => 'active', 'must' => false, 'last' => null, 'fails' => 0, 'c' => 2],
      ['id' => 4, 'login' => 'tekshiruv', 'name' => 'Rahimov Bekzod Olimovich', 'title' => 'Stajyor', 'dept' => "Pop t. bo‘limi", 'role' => 'viewer', 'until' => '2027-03-31', 'status' => 'active', 'must' => false, 'last' => null, 'fails' => 0, 'c' => 3],
    ],
    'nextId' => 5,
    'cfg' => ['autolock' => 5, 'attempts' => 5, 'org' => '', 'logo' => ''],
  ];
  $db->beginTransaction();
  kvPut($db, 'auth', $auth, 'system');
  // Namunaviy (demo) parollar — README'dagi bilan bir xil; ishga tushirishda almashtirilishi kerak.
  $s = $db->prepare("INSERT IGNORE INTO pw (login, h) VALUES (?, ?)");
  foreach (['admin' => 'Admin2026', 'nazorat' => 'Nazorat2026', 'ijrochi' => 'Ijro2026', 'tekshiruv' => 'Tekshir2026'] as $l => $p) $s->execute([$l, password_hash($p, PASSWORD_DEFAULT)]);
  $db->commit();
}

try { schema($db); seed($db); } catch (Throwable $e) { fail('schema', 500); }

/* --- yordamchilar --- */
function body(): array {
  $raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
  if ($raw === false || strlen($raw) > MAX_BODY) fail('too_big', 413);
  if (($_SERVER['HTTP_CONTENT_ENCODING'] ?? '') === 'gzip' || substr($raw, 0, 2) === "\x1f\x8b") { $raw = @gzdecode($raw); if ($raw === false) fail('gzip'); }
  $j = json_decode($raw ?: '{}', true); if (!is_array($j)) fail('json'); return $j;
}
function findUser(array $auth, string $login): ?array { foreach ($auth['users'] as $u) if (($u['login'] ?? '') === $login) return $u; return null; }
function permsOf(array $auth, array $u): array { foreach ($auth['roles'] as $r) if ($r['id'] === $u['role']) return $r['perms'] ?? []; return []; }
function userOk(array $u): ?string {
  if (($u['status'] ?? '') === 'blocked') return 'blocked';
  if (($u['until'] ?? '9999') < date('Y-m-d')) return 'expired';
  return null;
}
function patchUser(PDO $db, string $login, callable $fn): void {
  $a = kvGet($db, 'auth'); $doc = $a['doc'];
  foreach ($doc['users'] as &$u) if ($u['login'] === $login) $fn($u);
  unset($u); kvPut($db, 'auth', $doc, 'system');
}
function authed(PDO $db): array {
  $t = $_SERVER['HTTP_X_TOKEN'] ?? ''; if (!preg_match('/^[a-f0-9]{64}$/', $t)) fail('auth', 401);
  $s = $db->prepare("SELECT login, exp, seen FROM tok WHERE h = ?"); $s->execute([hash('sha256', $t)]); $r = $s->fetch();
  if (!$r || $r['exp'] < time()) fail('auth', 401);
  $auth = kvGet($db, 'auth')['doc']; $u = findUser($auth, $r['login']);
  if (!$u) fail('gone', 401);
  if ($why = userOk($u)) fail($why, 401);
  if (time() - (int)$r['seen'] > 60) $db->prepare("UPDATE tok SET seen = ? WHERE h = ?")->execute([time(), hash('sha256', $t)]);
  return ['login' => $r['login'], 'u' => $u, 'perms' => permsOf($auth, $u), 'auth' => $auth, 'tok' => hash('sha256', $t)];
}
function need(array $me, string ...$p): void { foreach ($p as $x) if (in_array($x, $me['perms'], true)) return; fail('forbidden', 403); }
function cleanLogin($s): string { $s = strtolower(trim((string)$s)); if (!preg_match('/^[a-z0-9._-]{3,32}$/', $s)) fail('login'); return $s; }
function pwStrong(string $p): bool { return mb_strlen($p) >= 8 && preg_match('/\d/', $p) && preg_match('/\p{L}/u', $p); }

$a = $_GET['a'] ?? 'ping';
try {
  switch ($a) {
    case 'ping':
      out(['ok' => true, 'rev' => curRev($db), 't' => time(), 'v' => 1]);

    case 'login': {
      $b = body(); $login = cleanLogin($b['login'] ?? ''); $p = (string)($b['password'] ?? '');
      $auth = kvGet($db, 'auth')['doc']; $u = findUser($auth, $login); $max = (int)($auth['cfg']['attempts'] ?? 5);
      if ($u && ($why = userOk($u))) fail($why, 403);
      $s = $db->prepare("SELECT h, fails FROM pw WHERE login = ?"); $s->execute([$login]); $r = $s->fetch();
      if (!$u || !$r) { usleep(400000); fail('wrong', 403, ['left' => $max]); }
      if (!password_verify($p, $r['h'])) {
        $f = (int)$r['fails'] + 1; $db->prepare("UPDATE pw SET fails = ? WHERE login = ?")->execute([$f, $login]);
        if ($f >= $max) { $db->beginTransaction(); patchUser($db, $login, function (&$x) use ($f) { $x['status'] = 'blocked'; $x['fails'] = $f; }); $db->commit(); fail('nowblocked', 403); }
        usleep(400000); fail('wrong', 403, ['left' => $max - $f]);
      }
      if (password_needs_rehash($r['h'], PASSWORD_DEFAULT)) $db->prepare("UPDATE pw SET h = ? WHERE login = ?")->execute([password_hash($p, PASSWORD_DEFAULT), $login]);
      $db->prepare("UPDATE pw SET fails = 0 WHERE login = ?")->execute([$login]);
      $t = bin2hex(random_bytes(32)); $dev = substr(preg_replace('/[^\w .-]/u', '', (string)($_SERVER['HTTP_X_DEV'] ?? '')), 0, 64);
      $db->prepare("INSERT INTO tok (h, login, exp, dev, seen) VALUES (?, ?, ?, ?, ?)")->execute([hash('sha256', $t), $login, time() + TOKEN_DAYS * 86400, $dev, time()]);
      $db->prepare("DELETE FROM tok WHERE exp < ?")->execute([time()]);
      $db->beginTransaction(); patchUser($db, $login, function (&$x) { $x['last'] = date('d.m.Y H:i'); $x['fails'] = 0; }); $db->commit();
      out(['ok' => true, 'token' => $t, 'login' => $login, 'must' => !empty($u['must'])]);
    }

    case 'logout': { $me = authed($db); $db->prepare("DELETE FROM tok WHERE h = ?")->execute([$me['tok']]); out(['ok' => true]); }

    case 'sync': {
      // ?since=REV&base=REV — faqat o'zgargan narsalar qaytadi
      $me = authed($db); $since = max(0, (int)($_GET['since'] ?? 0)); $haveBase = (int)($_GET['base'] ?? -1);
      $res = ['ok' => true, 'rev' => curRev($db), 'me' => $me['login']];
      $auth = kvGet($db, 'auth');
      if ($auth['rev'] > $since) $res['auth'] = ['rev' => $auth['rev'], 'doc' => $auth['doc']];
      $s = $db->query("SELECT rev, upd, by_login FROM kv WHERE k = 'base'"); $bm = $s->fetch();
      $res['baseRev'] = $bm ? (int)$bm['rev'] : 0;
      if ($bm && (int)$bm['rev'] !== $haveBase) { $b = kvGet($db, 'base'); $res['base'] = ['rev' => $b['rev'], 'doc' => $b['doc']]; }
      $all = in_array('journal_all', $me['perms'], true); $own = in_array('journal_own', $me['perms'], true);
      $q = "SELECT rev, kind, login, v FROM ev WHERE rev > ?" . ($all ? '' : " AND login = ?") . " ORDER BY rev LIMIT 3000";
      $s = $db->prepare($q); $s->execute($all ? [$since] : [$since, $me['login']]);
      $res['ev'] = array_map(fn($r) => ['rev' => (int)$r['rev'], 'kind' => $r['kind'], 'login' => $r['login'], 'v' => json_decode($r['v'], true)], ($all || $own) ? $s->fetchAll() : []);
      if (count($res['ev']) === 3000) $res['more'] = true;
      out($res);
    }

    case 'push': {
      // qurilmada to'plangan jurnal yozuvlari va dalolatnomalar (internet yo'q paytdagilari ham)
      $me = authed($db); $b = body(); $n = 0;
      $s = $db->prepare("INSERT IGNORE INTO ev (rev, kind, cid, login, v, ts) VALUES (?, ?, ?, ?, ?, ?)");
      $db->beginTransaction();
      foreach (array_slice($b['ev'] ?? [], 0, 500) as $e) {
        $kind = in_array($e['kind'] ?? '', ['log', 'act'], true) ? $e['kind'] : null; $v = $e['v'] ?? null;
        $cid = substr(preg_replace('/[^\w-]/', '', (string)($v['id'] ?? '')), 0, 48);
        if (!$kind || !is_array($v) || $cid === '') continue;
        $chk = $db->prepare("SELECT 1 FROM ev WHERE kind = ? AND cid = ?"); $chk->execute([$kind, $cid]); if ($chk->fetch()) continue;
        $s->execute([nextRev($db), $kind, $cid, $me['login'], json_encode($v, JSON_UNESCAPED_UNICODE), time()]); $n++;
      }
      $db->commit();
      out(['ok' => true, 'n' => $n, 'rev' => curRev($db)]);
    }

    case 'base': {
      // butun qidiruv ro'yxatini almashtirish (faqat "base" huquqi bilan)
      $me = authed($db); need($me, 'base'); $b = body(); $doc = $b['doc'] ?? null;
      if (!is_array($doc) || !isset($doc['rows']) || !is_array($doc['rows'])) fail('doc');
      if (count($doc['rows']) > 200000) fail('too_many', 413);
      $db->beginTransaction(); $rev = kvPut($db, 'base', $doc, $me['login']); $db->commit();
      out(['ok' => true, 'rev' => $rev]);
    }

    case 'auth': {
      // xodimlar, rollar va sozlamalar hujjati (users / roles / settings huquqlaridan biri bilan)
      $me = authed($db); need($me, 'users', 'roles', 'settings'); $b = body(); $doc = $b['doc'] ?? null;
      if (!is_array($doc) || !is_array($doc['users'] ?? null) || !is_array($doc['roles'] ?? null)) fail('doc');
      $logins = [];
      foreach ($doc['users'] as $u) { $l = cleanLogin($u['login'] ?? ''); if (isset($logins[$l])) fail('dup'); $logins[$l] = 1; }
      $admins = array_filter($doc['users'], fn($u) => ($u['role'] ?? '') === 'admin' && ($u['status'] ?? '') === 'active');
      if (!$admins) fail('lastadmin');
      $db->beginTransaction();
      $cur = kvGet($db, 'auth')['doc'];
      foreach ($doc['users'] as &$u) { $o = findUser($cur, $u['login']); if ($o && !empty($o['last'])) $u['last'] = $o['last']; if (($u['status'] ?? '') === 'active') { $db->prepare("UPDATE pw SET fails = 0 WHERE login = ?")->execute([$u['login']]); } }
      unset($u);
      $gone = array_diff(array_column($cur['users'], 'login'), array_keys($logins));
      foreach ($gone as $l) { $db->prepare("DELETE FROM pw WHERE login = ?")->execute([$l]); $db->prepare("DELETE FROM tok WHERE login = ?")->execute([$l]); }
      $rev = kvPut($db, 'auth', $doc, $me['login']); $db->commit();
      out(['ok' => true, 'rev' => $rev]);
    }

    case 'setpw': {
      // administrator xodimga (vaqtinchalik) parol beradi
      $me = authed($db); need($me, 'users'); $b = body(); $login = cleanLogin($b['login'] ?? ''); $p = (string)($b['password'] ?? '');
      if (mb_strlen($p) < 6) fail('weak');
      $db->prepare("REPLACE INTO pw (login, h, fails) VALUES (?, ?, 0)")->execute([$login, password_hash($p, PASSWORD_DEFAULT)]);
      $db->prepare("DELETE FROM tok WHERE login = ?")->execute([$login]);
      out(['ok' => true]);
    }

    case 'mypw': {
      // xodim o'z parolini almashtiradi
      $me = authed($db); $b = body(); $old = (string)($b['old'] ?? ''); $p = (string)($b['password'] ?? '');
      if (!pwStrong($p)) fail('weak');
      $s = $db->prepare("SELECT h FROM pw WHERE login = ?"); $s->execute([$me['login']]); $h = $s->fetchColumn();
      if ($old !== '' && (!$h || !password_verify($old, $h))) fail('wrong', 403);
      if ($old === '' && empty($me['u']['must'])) fail('old');
      $db->beginTransaction();
      $db->prepare("REPLACE INTO pw (login, h, fails) VALUES (?, ?, 0)")->execute([$me['login'], password_hash($p, PASSWORD_DEFAULT)]);
      $db->prepare("DELETE FROM tok WHERE login = ? AND h <> ?")->execute([$me['login'], $me['tok']]);
      patchUser($db, $me['login'], function (&$x) { $x['must'] = false; });
      $db->commit();
      out(['ok' => true]);
    }

    case 'devices': {
      $me = authed($db); need($me, 'users');
      $r = $db->query("SELECT login, dev, seen FROM tok WHERE exp > " . time() . " ORDER BY seen DESC LIMIT 200")->fetchAll();
      out(['ok' => true, 'list' => $r, 't' => time()]);
    }

    default: fail('unknown', 404);
  }
} catch (Throwable $e) {
  if ($db->inTransaction()) $db->rollBack();
  error_log('mibq: ' . $e->getMessage());
  fail('server', 500);
}
