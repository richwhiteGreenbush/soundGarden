<?php
declare(strict_types=1);

namespace SoundGarden;

use PDO;

/** Sound Library queries. Only public + approved songs are listed; unlisted ones open by code. */
final class Sounds
{
    private const LIST_COLUMNS = 'share_code, title, blurb, maker_name, gardener, tempo, scale, length_beats, tags, plant_mix,
        has_drums, has_melody, thumbnail_path, featured, curated, remix_of, remix_count, play_count, heart_count, created_at';

    private const SORTS = [
        'new' => 's.created_at DESC',
        'plays' => 's.play_count DESC, s.created_at DESC',
        'remixes' => 's.remix_count DESC, s.created_at DESC',
        'hearts' => 's.heart_count DESC, s.created_at DESC',
        'featured' => 's.featured DESC, s.created_at DESC',
    ];

    public function __construct(private PDO $db)
    {
    }

    /** Search and browse the public library. */
    public function search(array $p): array
    {
        $where = ["s.visibility = 'public'", "s.status = 'approved'"];
        $args = [];
        $join = '';

        $q = trim((string) ($p['q'] ?? ''));
        if ($q !== '') {
            // each word as a prefix match, quoted so FTS syntax in user input is harmless
            $terms = array_filter(preg_split('/\s+/', preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $q)));
            if ($terms) {
                $join = 'JOIN sounds_fts f ON f.rowid = s.id';
                $where[] = 'sounds_fts MATCH ?';
                $args[] = implode(' ', array_map(fn ($t) => '"' . $t . '"*', $terms));
            }
        }
        foreach (array_filter(explode(',', (string) ($p['tags'] ?? ''))) as $tag) {
            $where[] = "(' ' || s.tags || ' ') LIKE ?";
            $args[] = '% ' . preg_replace('/[^a-z]/', '', strtolower($tag)) . ' %';
        }
        $tempo = (string) ($p['tempo'] ?? '');
        if ($tempo === 'slow') $where[] = 's.tempo < 90';
        if ($tempo === 'medium') $where[] = 's.tempo BETWEEN 90 AND 115';
        if ($tempo === 'fast') $where[] = 's.tempo > 115';
        if (!empty($p['gardener'])) {
            $where[] = 's.gardener = ?';
            $args[] = (string) $p['gardener'];
        }
        if (!empty($p['drums'])) $where[] = 's.has_drums = 1';
        if (!empty($p['melody'])) $where[] = 's.has_melody = 1';
        if (!empty($p['featured'])) $where[] = 's.featured > 0';

        $order = self::SORTS[(string) ($p['sort'] ?? 'new')] ?? self::SORTS['new'];
        $per = max(1, min(48, (int) ($p['per'] ?? 24)));
        $page = max(1, (int) ($p['page'] ?? 1));
        $sqlWhere = implode(' AND ', $where);

        $count = $this->db->prepare("SELECT COUNT(*) FROM sounds s $join WHERE $sqlWhere");
        $count->execute($args);
        $total = (int) $count->fetchColumn();

        $cols = implode(', ', array_map(fn ($c) => 's.' . trim($c), explode(',', self::LIST_COLUMNS)));
        $stmt = $this->db->prepare("SELECT $cols FROM sounds s $join WHERE $sqlWhere ORDER BY $order LIMIT $per OFFSET " . (($page - 1) * $per));
        $stmt->execute($args);

        return [
            'items' => array_map([self::class, 'shape'], $stmt->fetchAll()),
            'page' => $page,
            'per' => $per,
            'total' => $total,
        ];
    }

    /** One song by code (public or unlisted, never hidden), with its garden file and remix family. */
    public function find(string $code): ?array
    {
        $stmt = $this->db->prepare('SELECT ' . self::LIST_COLUMNS . ", garden_json, visibility FROM sounds WHERE share_code = ? AND status != 'hidden'");
        $stmt->execute([$code]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $song = self::shape($row);
        $song['visibility'] = $row['visibility'];
        $song['garden'] = json_decode($row['garden_json'], true);
        $remixes = $this->db->prepare("SELECT share_code, title, maker_name FROM sounds WHERE remix_of = ? AND status != 'hidden' ORDER BY created_at DESC LIMIT 24");
        $remixes->execute([$code]);
        $song['remixes'] = $remixes->fetchAll();
        return $song;
    }

    /** Count a play or a heart, at most once per visitor per day. Returns the new count or null. */
    public function count(string $code, string $kind, string $visitor): ?int
    {
        $col = $kind === 'heart' ? 'heart_count' : 'play_count';
        $id = $this->db->prepare("SELECT id FROM sounds WHERE share_code = ? AND status != 'hidden'");
        $id->execute([$code]);
        $soundId = $id->fetchColumn();
        if (!$soundId) {
            return null;
        }
        $ins = $this->db->prepare('INSERT OR IGNORE INTO counters (sound_id, kind, visitor, day) VALUES (?, ?, ?, date(\'now\'))');
        $ins->execute([$soundId, $kind, $visitor]);
        if ($ins->rowCount() > 0) {
            $this->db->prepare("UPDATE sounds SET $col = $col + 1 WHERE id = ?")->execute([$soundId]);
        }
        $n = $this->db->prepare("SELECT $col FROM sounds WHERE id = ?");
        $n->execute([$soundId]);
        return (int) $n->fetchColumn();
    }

    private static function shape(array $r): array
    {
        return [
            'share_code' => $r['share_code'],
            'title' => $r['title'],
            'blurb' => $r['blurb'],
            'maker_name' => $r['maker_name'],
            'gardener' => $r['gardener'],
            'tempo' => (int) $r['tempo'],
            'scale' => $r['scale'],
            'length_beats' => (int) $r['length_beats'],
            'tags' => array_values(array_filter(explode(' ', $r['tags']))),
            'plant_mix' => json_decode($r['plant_mix'], true) ?: new \stdClass(),
            'has_drums' => (bool) $r['has_drums'],
            'has_melody' => (bool) $r['has_melody'],
            'thumbnail_path' => $r['thumbnail_path'],
            'featured' => (int) $r['featured'],
            'curated' => (bool) $r['curated'],
            'remix_of' => $r['remix_of'],
            'remix_count' => (int) $r['remix_count'],
            'play_count' => (int) $r['play_count'],
            'heart_count' => (int) $r['heart_count'],
            'created_at' => $r['created_at'],
        ];
    }
}
