<?php
declare(strict_types=1);

namespace SoundGarden;

use PDO;

/** SQLite connection in WAL mode (same approach as Edusim). */
final class Db
{
    public static function path(): string
    {
        return getenv('SOUNDGARDEN_DB') ?: dirname(__DIR__) . '/db/soundgarden.sqlite';
    }

    public static function connect(?string $path = null): PDO
    {
        $pdo = new PDO('sqlite:' . ($path ?? self::path()), null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
        return $pdo;
    }
}
