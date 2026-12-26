<?php

declare(strict_types=1);

require_once __DIR__ . '/Zodiac.php';

/**
 * Stammdaten des Paares: zwei Namen, zwei Sternzeichen, ein Startdatum —
 * plus eine Admin-PIN (leichte Barriere gegen kreative Mitbewohner-Hände).
 *
 * Gespeichert in data/couple.json; der PIN-Hash liegt getrennt in data/pin.php.
 * Manche Webserver liefern .json-Dateien direkt aus (nginx kennt kein
 * .htaccess) — eine .php-Datei führen sie aus, und die sagt nichts. Der
 * coupleKey fließt in alle Rng-Seeds —
 * ändert sich das Paar, ändert sich deterministisch das gesamte Programm.
 * Die PIN ist bewusst NICHT Teil des coupleKey: Eine PIN-Änderung darf die
 * Horoskop-Zeitlinie nicht anfassen. Eingefrorene Tage mit fremdem coupleKey
 * werden beim Ausliefern verworfen; save() räumt sie zusätzlich direkt weg.
 */
final class Couple
{
    public const NAME_MAX = 24;

    /** 4–8 Ziffern: Haustür-Niveau, kein Tresor — mehr braucht der Flunk nicht. */
    public const PIN_PATTERN = '/^\d{4,8}$/D';

    /** Vorspann von data/pin.php: Wer die Datei aufruft, bekommt eine leere Antwort. */
    private const PIN_GUARD = "<?php http_response_code(404); exit; ?>\n";

    /** @return ?array{a:array{name:string,sign:string}, b:array{name:string,sign:string}, since:string, pinHash:?string} */
    public static function load(): ?array
    {
        if (!is_file(COUPLE_FILE)) {
            return null;
        }
        $raw = file_get_contents(COUPLE_FILE);
        $c   = ($raw !== false) ? json_decode($raw, true) : null;

        if (!is_array($c)
            || !is_string($c['a']['name'] ?? null) || !is_string($c['a']['sign'] ?? null)
            || !is_string($c['b']['name'] ?? null) || !is_string($c['b']['sign'] ?? null)
            || !is_string($c['since'] ?? null)
            || !Zodiac::exists($c['a']['sign']) || !Zodiac::exists($c['b']['sign'])) {
            return null; // kaputte Datei ⇒ wie "nicht eingerichtet" behandeln
        }

        // Bis 2.2.1 stand der PIN-Hash mit in couple.json. Taucht er dort auf,
        // gilt er und zieht um; klappt das nicht, bleibt alles, wie es war.
        $hash = $c['pinHash'] ?? null;
        if (is_string($hash) && $hash !== '') {
            if (self::writePin($hash)) {
                unset($c['pinHash']);
                self::writeAtomic(COUPLE_FILE, self::encode($c));
            }
        } else {
            $hash = self::readPin();
        }

        return ['a' => ['name' => $c['a']['name'], 'sign' => $c['a']['sign']],
                'b' => ['name' => $c['b']['name'], 'sign' => $c['b']['sign']],
                'since' => $c['since'],
                'pinHash' => $hash];
    }

    private static function readPin(): ?string
    {
        $raw = is_file(PIN_FILE) ? file_get_contents(PIN_FILE) : false;
        if ($raw === false || !str_starts_with($raw, self::PIN_GUARD)) {
            return null;
        }
        $hash = trim(substr($raw, strlen(self::PIN_GUARD)));

        return $hash !== '' ? $hash : null;
    }

    private static function writePin(string $hash): bool
    {
        return self::writeAtomic(PIN_FILE, self::PIN_GUARD . $hash . "\n") && self::readPin() === $hash;
    }

    private static function writeAtomic(string $file, string $content): bool
    {
        $tmp = $file . '.tmp.' . getmypid();
        if (@file_put_contents($tmp, $content, LOCK_EX) === strlen($content) && @rename($tmp, $file)) {
            return true;
        }
        @unlink($tmp);

        return false;
    }

    private static function encode(array $data): string
    {
        return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    }

    /**
     * Validiert + speichert die Stammdaten (atomar). `since` bleibt beim
     * Re-Setup erhalten — die Zeitrechnung startet mit der Erstinstallation.
     *
     * @param array{name?:mixed, sign?:mixed} $a
     * @param array{name?:mixed, sign?:mixed} $b
     * @param string $pinHash bereits gehashte Admin-PIN (self::hashPin)
     * @throws InvalidArgumentException bei Validierungsfehlern (Klartext, user-tauglich)
     * @throws RuntimeException wenn data/ nicht beschreibbar ist
     */
    public static function save(array $a, array $b, string $pinHash): array
    {
        $clean = [
            'a' => ['name' => self::cleanName($a['name'] ?? '', 'Person Eins'), 'sign' => self::cleanSign($a['sign'] ?? '', 'Person Eins')],
            'b' => ['name' => self::cleanName($b['name'] ?? '', 'Person Zwei'), 'sign' => self::cleanSign($b['sign'] ?? '', 'Person Zwei')],
        ];

        $previous = self::load();
        $clean['since']     = $previous['since'] ?? date('Y-m-d');
        $clean['updatedAt'] = date('c');

        if (!is_dir(DATA_DIR) && !@mkdir(DATA_DIR, 0775, true)) {
            throw new RuntimeException('Datenordner data/ lässt sich nicht anlegen (Schreibrechte prüfen).');
        }

        if (!self::writePin($pinHash) || !self::writeAtomic(COUPLE_FILE, self::encode($clean))) {
            throw new RuntimeException('Die Stammdaten in data/ lassen sich nicht schreiben (Schreibrechte prüfen).');
        }
        $clean['pinHash'] = $pinHash;

        // Neues Paar ⇒ neue Zeitlinie: eingefrorene Tage des alten Schlüssels
        // entsorgen. Auch bei bloß geänderter Schreibweise (kim → Kim): Der
        // Schlüssel bleibt dann gleich, die alten Texte trügen aber den alten Namen.
        if ($previous !== null
            && (self::key($previous) !== self::key($clean)
                || $previous['a']['name'] !== $clean['a']['name']
                || $previous['b']['name'] !== $clean['b']['name'])) {
            foreach (glob(DAYS_DIR . '/*.json') ?: [] as $file) {
                @unlink($file);
            }
        }

        return $clean;
    }

    /** Validiert das PIN-Format und liefert den Hash für save(). */
    public static function hashPin(mixed $pin): string
    {
        if (!is_string($pin) || !preg_match(self::PIN_PATTERN, $pin)) {
            throw new InvalidArgumentException('Die Admin-PIN braucht 4 bis 8 Ziffern — gut merkbar, schwer verwechselbar.');
        }

        return password_hash($pin, PASSWORD_DEFAULT);
    }

    /** Prüft eine eingegebene PIN gegen die gespeicherten Stammdaten. */
    public static function verifyPin(array $couple, mixed $pin): bool
    {
        $hash = $couple['pinHash'] ?? null;

        return is_string($pin) && is_string($hash) && $hash !== '' && password_verify($pin, $hash);
    }

    /**
     * Kurzer, stabiler Fingerabdruck des Paares — Bestandteil aller Rng-Seeds.
     * Bewusst OHNE PIN: Eine PIN-Änderung darf die Zeitlinie nicht verschieben.
     */
    public static function key(array $couple): string
    {
        $norm = mb_strtolower(trim($couple['a']['name'])) . '|' . $couple['a']['sign'] . '|'
              . mb_strtolower(trim($couple['b']['name'])) . '|' . $couple['b']['sign'];

        return substr(sha1($norm), 0, 12);
    }

    /** Personen-Objekt inkl. Tierkreis-Metadaten für Generator & API. */
    public static function person(array $couple, string $slot): array
    {
        $p    = $couple[$slot];
        $sign = Zodiac::get($p['sign']);

        return [
            'slot'        => $slot,
            'name'        => $p['name'],
            'signKey'     => $p['sign'],
            'sign'        => $sign['name'],
            'signPlural'  => $sign['plural'],
            'glyph'       => $sign['glyph'],
            'emoji'       => $sign['emoji'],
            'element'     => $sign['elementMeta']['name'],
            'elementKey'  => $sign['element'],
            'chronoLabel' => $sign['elementMeta']['chronoLabel'],
        ];
    }

    private static function cleanName(mixed $name, string $who): string
    {
        if (!is_string($name)) {
            throw new InvalidArgumentException("$who braucht einen Namen.");
        }
        // Steuerzeichen raus, Whitespace normalisieren.
        $name = trim(preg_replace('/[\p{C}]+/u', '', $name) ?? '');
        $name = preg_replace('/\s+/u', ' ', $name) ?? '';

        if ($name === '') {
            throw new InvalidArgumentException("$who braucht einen Namen — die Sterne rufen ungern „Hallo, du da“.");
        }
        if (mb_strlen($name) > self::NAME_MAX) {
            throw new InvalidArgumentException("Der Name von $who ist länger als " . self::NAME_MAX . ' Zeichen — die Sterne kürzen nicht gern.');
        }

        return $name;
    }

    private static function cleanSign(mixed $sign, string $who): string
    {
        if (!is_string($sign) || !Zodiac::exists($sign)) {
            throw new InvalidArgumentException("$who braucht ein Sternzeichen aus dem Tierkreis (nicht aus dem Bastelladen).");
        }

        return $sign;
    }
}
