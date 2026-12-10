<?php
// Create the Sound Library database (if needed) and load the curated starter songs.
//   php api/bin/init-db.php            create/upgrade + upsert curated songs
//   php api/bin/init-db.php --reset    delete the database file first
declare(strict_types=1);

require dirname(__DIR__) . '/vendor/autoload.php';

use SoundGarden\Db;

$path = Db::path();
if (in_array('--reset', $argv, true)) {
    foreach ([$path, "$path-wal", "$path-shm"] as $f) {
        if (is_file($f)) unlink($f);
    }
}
if (!is_dir(dirname($path))) mkdir(dirname($path), 0775, true);

$db = Db::connect($path);
$db->exec(file_get_contents(dirname(__DIR__) . '/db/schema.sql'));

$songs = json_decode(file_get_contents(dirname(__DIR__) . '/db/seed/curated.json'), true, 512, JSON_THROW_ON_ERROR);
$upsert = $db->prepare(<<<SQL
INSERT INTO sounds (share_code, edit_key_hash, title, blurb, maker_name, garden_json, gardener, tempo, scale, length_beats,
                    tags, plant_mix, has_drums, has_melody, thumbnail_path, visibility, status, featured, curated)
VALUES (:share_code, :edit_key_hash, :title, :blurb, :maker_name, :garden_json, :gardener, :tempo, :scale, :length_beats,
        :tags, :plant_mix, :has_drums, :has_melody, :thumbnail_path, 'public', 'approved', :featured, 1)
ON CONFLICT(share_code) DO UPDATE SET
  title = excluded.title, blurb = excluded.blurb, garden_json = excluded.garden_json, gardener = excluded.gardener,
  tempo = excluded.tempo, tags = excluded.tags, plant_mix = excluded.plant_mix, has_drums = excluded.has_drums,
  has_melody = excluded.has_melody, thumbnail_path = excluded.thumbnail_path, featured = excluded.featured,
  updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
SQL);

$db->beginTransaction();
foreach ($songs as $s) {
    $upsert->execute([
        ':share_code' => $s['share_code'],
        // Curated songs are managed by admins, so their edit key is random and thrown away.
        ':edit_key_hash' => password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT),
        ':title' => $s['title'],
        ':blurb' => $s['blurb'] ?? '',
        ':maker_name' => $s['maker_name'],
        ':garden_json' => json_encode($s['garden'], JSON_UNESCAPED_SLASHES),
        ':gardener' => $s['gardener'],
        ':tempo' => $s['tempo'],
        ':scale' => $s['scale'],
        ':length_beats' => $s['length_beats'],
        ':tags' => implode(' ', $s['tags']),
        ':plant_mix' => json_encode($s['plant_mix']),
        ':has_drums' => $s['has_drums'] ? 1 : 0,
        ':has_melody' => $s['has_melody'] ? 1 : 0,
        ':thumbnail_path' => $s['thumbnail_path'],
        ':featured' => $s['featured'],
    ]);
}
$db->commit();

$n = $db->query('SELECT COUNT(*) FROM sounds')->fetchColumn();
echo "Sound Library ready at $path ($n songs).\n";
