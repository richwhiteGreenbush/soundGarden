<?php
// Sound Library API (Slim 4). Routes per plan §6c:
//   GET  /sounds?q=&tags=&tempo=&gardener=&drums=&melody=&featured=&sort=&page=&per=
//   GET  /sounds/featured
//   GET  /sounds/{code}
//   POST /sounds/{code}/play   and   /sounds/{code}/heart   (once per visitor per day)
// Not built yet (M5 / M6b): POST /sounds (share), PUT/DELETE with edit key, /remix, /report, /admin/*.
declare(strict_types=1);

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Factory\AppFactory;
use SoundGarden\Db;
use SoundGarden\Sounds;
use SoundGarden\ShareCode;

require __DIR__ . '/vendor/autoload.php';

// Server-only settings (SOUNDGARDEN_SALT etc.) can live in config.local.php, which git ignores and the
// deploy script writes: shared hosts don't reliably pass Apache SetEnv through a rewrite to PHP.
if (is_file(__DIR__ . '/config.local.php')) {
    foreach ((array) require __DIR__ . '/config.local.php' as $key => $value) {
        if (getenv($key) === false) putenv("$key=$value");
    }
}

$app = AppFactory::create();
// Works both at the web root (php -S) and in a sub-folder such as /soundgarden/api
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
if ($base !== '') {
    $app->setBasePath($base);
}
$app->addRoutingMiddleware();
$errors = $app->addErrorMiddleware((bool) getenv('SOUNDGARDEN_DEBUG'), true, true);
$errors->getDefaultErrorHandler()->forceContentType('application/json');

function json(Response $res, $data, int $status = 200): Response
{
    $res->getBody()->write(json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    return $res->withHeader('Content-Type', 'application/json; charset=utf-8')
        ->withHeader('Cache-Control', $status === 200 && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' ? 'public, max-age=30' : 'no-store')
        ->withStatus($status);
}

function visitor(Request $req): string
{
    // hashed, salted and rotated daily: no raw IPs are stored
    $ip = $req->getServerParams()['REMOTE_ADDR'] ?? '0';
    $salt = getenv('SOUNDGARDEN_SALT') ?: 'change-me-in-production';
    return substr(hash('sha256', $salt . '|' . date('Y-m-d') . '|' . $ip), 0, 24);
}

$sounds = fn () => new Sounds(Db::connect());

$app->get('/sounds', function (Request $req, Response $res) use ($sounds) {
    return json($res, $sounds()->search($req->getQueryParams()));
});

$app->get('/sounds/featured', function (Request $req, Response $res) use ($sounds) {
    return json($res, $sounds()->search(['featured' => 1, 'sort' => 'featured', 'per' => 24]));
});

$app->get('/sounds/{code}', function (Request $req, Response $res, array $a) use ($sounds) {
    if (!ShareCode::valid($a['code'])) return json($res, ['error' => 'bad_code'], 400);
    $song = $sounds()->find($a['code']);
    return $song ? json($res, $song) : json($res, ['error' => 'not_found'], 404);
});

$app->post('/sounds/{code}/{kind:play|heart}', function (Request $req, Response $res, array $a) use ($sounds) {
    if (!ShareCode::valid($a['code'])) return json($res, ['error' => 'bad_code'], 400);
    $n = $sounds()->count($a['code'], $a['kind'], visitor($req));
    return $n === null ? json($res, ['error' => 'not_found'], 404) : json($res, [$a['kind'] . '_count' => $n]);
});

$app->run();
