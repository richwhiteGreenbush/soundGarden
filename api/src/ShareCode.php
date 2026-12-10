<?php
declare(strict_types=1);

namespace SoundGarden;

use PDO;

/** Kid-friendly share codes like "neon-tulip-42". TODO: reuse Edusim's word lists and generator. */
final class ShareCode
{
    private const A = ['neon', 'glow', 'moon', 'star', 'misty', 'velvet', 'sunny', 'cosmic', 'sleepy', 'bouncy', 'jolly', 'dreamy', 'fizzy', 'happy', 'lucky', 'mellow'];
    private const B = ['tulip', 'fern', 'mushroom', 'crystal', 'owl', 'firefly', 'petal', 'clover', 'acorn', 'moth', 'pebble', 'bloom', 'seed', 'willow', 'daisy', 'puddle'];

    public static function generate(PDO $db): string
    {
        for ($i = 0; $i < 50; $i++) {
            $code = self::A[random_int(0, count(self::A) - 1)] . '-' . self::B[random_int(0, count(self::B) - 1)] . '-' . random_int(10, 99);
            $q = $db->prepare('SELECT 1 FROM sounds WHERE share_code = ?');
            $q->execute([$code]);
            if (!$q->fetchColumn()) {
                return $code;
            }
        }
        throw new \RuntimeException('Could not find a free share code');
    }

    public static function valid(string $code): bool
    {
        return (bool) preg_match('/^[a-z]+-[a-z]+-\d{2,3}$/', $code);
    }
}
