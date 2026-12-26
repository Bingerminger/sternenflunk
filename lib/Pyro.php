<?php

declare(strict_types=1);

/**
 * Textpools fürs „Feuerwerk der Gefühle“ (2.3).
 *
 * Tonlage wie in Content.php: liebevoll frotzeln, nie verletzen; keine
 * Pronomen für {NAME}/{PARTNER}/{A}/{B}/{WER}, keine Genitive an Namen.
 *
 * Die Optik (Farbe, Emoji, Anzeigename, Effekt) je Gefühl liegt in
 * assets/js/pyro.js unter SFPyro.FEELINGS — neue Gefühle bitte immer auf
 * beiden Seiten ergänzen (und die Duette dazu).
 */
final class Pyro
{
    /** Reihenfolge ist Teil des Duett-Schlüssels — nur hinten anhängen. */
    public const GEFUEHLE = [
        'verliebtheit', 'lachlust', 'geborgenheit', 'abenteuerlust',
        'uebermut', 'sehnsucht', 'stolz', 'gelassenheit',
    ];

    /** Name der Tages-Show = Artikel + Content::STERNBILD_ADJEKTIVE + Nomen. */
    public const NOMEN = [
        ['Die', 'Kaskade'], ['Der', 'Goldregen'], ['Das', 'Sternenrad'], ['Der', 'Funkentanz'],
        ['Die', 'Herzrakete'], ['Das', 'Lichterfest'], ['Der', 'Kometenschwarm'], ['Die', 'Fontäne'],
        ['Das', 'Nachtkonzert'], ['Der', 'Himmelswalzer'], ['Die', 'Zündschnur'], ['Das', 'Glitzergewitter'],
        ['Der', 'Leuchtturm'], ['Die', 'Sternschnuppe'], ['Das', 'Seefeuer'], ['Der', 'Funkenflug'],
    ];

    /** Akt 1 und 2: das Tagesgefühl je Person. Platzhalter {NAME}, {PARTNER}. */
    public const LAGE = [
        'verliebtheit' => [
            'Bei {NAME} flattert heute alles, was flattern kann. Auslöser laut Messprotokoll: {PARTNER}, einfach so, im Türrahmen stehend.',
            '{NAME} hat Schmetterlinge im Bauch. Zählung abgebrochen bei 4.312, weil {PARTNER} kurz gelächelt hat.',
            '{NAME} schaut heute verdächtig oft zu {PARTNER} hinüber. Die Sterne haben mitgezählt und schweigen vornehm.',
            'Puls, Blick und Grinsen lassen nur einen Schluss zu: {NAME} ist verknallt wie am ersten Tag, nur mit besserem Timing.',
            '{NAME} vergisst heute mitten im Satz das Satzende. {PARTNER} stand im Blickfeld.',
            'Das Herz von {NAME} sendet heute auf UKW. {PARTNER} hat vollen Empfang.',
        ],
        'lachlust' => [
            '{NAME} lacht heute schon vor der Pointe. Und eine Stunde später noch mal, wenn {PARTNER} längst das Thema gewechselt hat.',
            'Kicherbereitschaft bei {NAME}: Stufe Rot. Ein schiefer Blick von {PARTNER} genügt, dann gibt es kein Halten.',
            '{NAME} findet heute alles komisch. Auch den Toaster. Vor allem den Toaster.',
            'Der Lachmuskel von {NAME} ist vorgewärmt. {PARTNER} sollte heute nichts trinken, wenn es spannend wird.',
            'Heute reicht ein Wort, und {NAME} muss sich setzen. Welches Wort das ist, weiß nur {PARTNER}.',
            '{NAME} hat Lachfalten auf Vorrat bestellt. Lieferung frei Haus durch {PARTNER}.',
        ],
        'geborgenheit' => [
            '{NAME} gibt heute Wärme ab wie ein Kachelofen. {PARTNER} wird dringend zum Anlehnen geraten.',
            'Heute ist {NAME} der gemütlichste Ort im Umkreis von 40 Kilometern. Öffnungszeiten für {PARTNER}: durchgehend.',
            '{NAME} braucht heute nur eins: {PARTNER}, eine Decke und Ruhe. Zählen war noch nie die Stärke der Liebe.',
            'Im Herzen von {NAME} brennt heute das kleine Licht im Flur. Für {PARTNER}, falls es später wird.',
            '{NAME} hat die Arme offen und den Feierabend vorverlegt. {PARTNER} weiß, was zu tun ist.',
            'An die Schulter von {NAME} passt heute genau ein Kopf. Er gehört {PARTNER}.',
        ],
        'abenteuerlust' => [
            '{NAME} will heute raus. Wohin, ist egal, Hauptsache {PARTNER} kommt mit und trägt die Brote.',
            'Bei {NAME} jucken die Wanderschuhe. {PARTNER} sollte vorsorglich Tee in die Kanne füllen.',
            '{NAME} biegt heute absichtlich falsch ab. {PARTNER} nennt es verfahren, die Sterne nennen es Entdeckung.',
            'Heute sagt {NAME} Ja, bevor die Frage fertig ist. {PARTNER} sollte sich also eine gute überlegen.',
            '{NAME} sucht auf der Landkarte Orte, die keiner aussprechen kann. {PARTNER} sucht schon mal die Koffer.',
            'Die Kompassnadel von {NAME} zeigt heute überallhin, nur nicht aufs Sofa. Begleitung durch {PARTNER} erwünscht.',
        ],
        'uebermut' => [
            '{NAME} hat heute Ideen. Mehrere. {PARTNER} sollte die zerbrechlichen Sachen höher stellen.',
            'Heute tanzt {NAME} beim Zähneputzen. {PARTNER} bekommt Zahnpasta ab und einen Kuss, in dieser Reihenfolge.',
            '{NAME} ist auf Krawall gebürstet, allerdings auf die liebe Art. Kitzelgefahr für {PARTNER}: sehr hoch.',
            'Die Vernunft von {NAME} hat heute frei. Sie hat gefragt, ob die von {PARTNER} mitkommen will.',
            '{NAME} wettet heute um alles. {PARTNER} gewinnt, sobald es um Kissen, Kekse oder Küsse geht.',
            '{NAME} hat Unfug im Tank, randvoll. {PARTNER} sitzt bereits auf dem Beifahrersitz.',
        ],
        'sehnsucht' => [
            '{NAME} vermisst {PARTNER} heute schon auf dem Weg von der Küche ins Bad. Die Strecke gilt als überbrückbar.',
            '{NAME} schaut heute länger aus dem Fenster als nötig. Am Horizont: Wolken. Im Kopf: {PARTNER}.',
            '{NAME} hat heute Heimweh nach einem Menschen. Anschrift bekannt: {PARTNER}.',
            'Das Handy von {NAME} liegt auffällig griffbereit. Eine Nachricht von {PARTNER} würde heute Wunder wirken.',
            '{NAME} riecht heute heimlich am Pullover von {PARTNER}. Die Sterne haben nichts gesehen.',
            'Die Gedanken von {NAME} nehmen heute ständig denselben Umweg. Er führt über {PARTNER}.',
        ],
        'stolz' => [
            '{NAME} geht heute zwei Zentimeter größer durch die Wohnung. Der Grund heißt {PARTNER}.',
            'Heute erzählt {NAME} allen von {PARTNER}. Auch denen, die nur nach der Uhrzeit gefragt haben.',
            '{NAME} hat etwas geschafft und wartet auf Applaus. {PARTNER} sollte schon mal die Hände anwärmen.',
            'Bei {NAME} steht heute ein Pokal im Kopfregal. Eingraviert ist der Name {PARTNER}.',
            '{NAME} würde {PARTNER} am liebsten in eine Vitrine stellen. Scheitert daran, dass man Vitrinen schlecht umarmen kann.',
            '{NAME} findet, dass ihr verdammt gut zusammen ausseht. Der Spiegel im Flur bestätigt das, {PARTNER} wird noch rot.',
        ],
        'gelassenheit' => [
            '{NAME} bringt heute nichts aus der Ruhe. Nicht mal die Art, wie {PARTNER} die Spülmaschine einräumt.',
            'Innerer Zustand von {NAME}: Bergsee. {PARTNER} darf hineinspringen, aber bitte mit Anlauf und Gefühl.',
            '{NAME} sagt heute „Das wird schon“ und hat erstaunlicherweise recht. {PARTNER} kann sich zurücklehnen.',
            '{NAME} antwortet heute auf alles mit einem Schulterzucken und einem Kuss. {PARTNER} hat keine weiteren Fragen.',
            'Im Kopf von {NAME} herrscht Windstille. Ideales Wetter, um {PARTNER} einfach beim Reden zuzusehen.',
            '{NAME} hat heute alle Zeit der Welt und möchte sie {PARTNER} schenken. Umtausch ausgeschlossen.',
        ],
    ];

    /** Akt 3: Gastauftritt eines dritten Gefühls. Platzhalter {A} {B} {WER} {ANDERE}. */
    public const GAST = [
        'Stand nicht im Programm, kommt aber jedes Mal, wenn {A} und {B} nebeneinandersitzen.',
        'Das hat {WER} bestellt. {ANDERE} tut ahnungslos und grinst trotzdem.',
        'Dieses Gefühl hat sich selbst eingeladen. Es wusste, dass bei euch noch Platz ist.',
        'Eine Leihgabe der Nachbargalaxie. Rückgabe erst, wenn ihr damit fertig seid.',
        'Wurde hinter dem Sofa gefunden, kurz abgestaubt und sofort in den Himmel geschossen.',
        'Die Sterne wollten eigentlich Pause machen. Dann hat {WER} gelacht.',
        'Kleine Zugabe des Hauses. Stammgäste bekommen immer eins mehr.',
        'Kam mit der Abendpost, Absender unleserlich. Die Handschrift sieht verdächtig nach {WER} aus.',
        'Hält angeblich nur Sekunden. Bei {A} und {B} sind es erfahrungsgemäß Jahre.',
        'Der Zünder klemmte. Erst als {WER} die Hand von {ANDERE} genommen hat, ging es los.',
        'Weil ihr gerade zusammen seid. Mehr Anlass brauchen die Sterne nicht.',
        'Der Himmel hat geübt. Für dieses Stück saß er die ganze Nacht an der Zündschnur.',
    ];

    /** Schlusssatz unter den Namen in Funkenschrift. {A} {B} {WER} {ANDERE}. */
    public const FINALE = [
        'Zwei Namen, ein Himmel. Mehr Platz brauchte es nie.',
        'So groß habt ihr noch nirgends gestanden. Passt gut da oben hin.',
        'Die Sterne haben kurz Platz gemacht. Für {A} und {B} rücken sie gern zusammen.',
        'Der See hat es gesehen, der Mond hat es gesehen. Ab jetzt ist es amtlich.',
        'Falls jemand fragt, wer da oben leuchtet: Das seid ihr. Jeden Tag, auch ohne Feuerwerk.',
        'Zugabe gibt es auf dem Sofa. Eintritt: ein Kuss.',
        'Das war das Finale. Das Beste sitzt allerdings neben dir.',
        '{WER} darf jetzt klatschen. {ANDERE} nimmt den Applaus in Küssen entgegen.',
        'Der Rauch verzieht sich, das Gefühl bleibt. Die Sterne haben nachgemessen.',
        'Ende der Vorstellung. Ihr dürft euch jetzt loslassen. Müsst ihr aber nicht.',
        'Kein Feuerwerk hält ewig. Dafür gibt es euch.',
        'Der Himmel räumt jetzt auf. Ihr bleibt bitte genau so sitzen.',
        'Ganz oben war schon immer Platz für zwei. Jetzt steht auch dran, für wen.',
        'Bitte merken: So sieht es aus, wenn {WER} an {ANDERE} denkt.',
    ];

    /** Schlusssätze an besonderen Tagen (Schlüssel = art aus dem Generator). */
    public const FINALE_ANLASS = [
        'neujahr' => [
            'Frohes neues Jahr, {A} und {B}! Der Himmel ist frisch gestrichen. Ihr dürft als Erste drauf.',
            'Das neue Jahr hat geklingelt und wollte zu euch. Lasst es rein, es hat Feuerwerk dabei.',
            'Alles auf Anfang, nur ihr zwei bleibt. Beste Entscheidung des Jahres, und es ist erst der erste Tag.',
        ],
        'weihnacht' => [
            'Frohe Weihnachten, {A} und {B}! Das schönste Geschenk sitzt schon neben euch.',
            'Der Stern über Bethlehem hatte gute Presse. Eure zwei leuchten aber auch nicht schlecht.',
            'Am Himmel brennt noch Licht, unterm Baum auch. Frohes Fest euch beiden!',
        ],
        'jubilaeum' => [
            'So lange schon! Der Himmel hat eigens Raketen nachbestellt.',
            'Jubiläum am See. {A} und {B}, bitte einmal verbeugen und dann küssen.',
            'Die Sterne haben mitgezählt und sich nur zweimal verrechnet. Herzlichen Glückwunsch!',
        ],
    ];

    /**
     * Gefühls-Duett: zwei Gefühle, eine Mischung. Schlüssel = beide Gefühle in
     * der Reihenfolge von GEFUEHLE, mit „+“ verbunden. Name (kommt in
     * Funkenschrift an den Himmel, daher höchstens 16 Zeichen) + Texte.
     *
     * @var array<string, array{0:string, 1:list<string>}>
     */
    public const DUETTE = [
        'verliebtheit+verliebtheit' => ['Turteltaumel', [
            'Beide verknallt, keiner passt auf den Herd auf. Das Abendessen wird heute leicht geröstet serviert.',
            'Zwei Herzen, ein Kreisverkehr. Ihr dreht seit Langem Runden und wollt gar nicht raus.',
        ]],
        'verliebtheit+lachlust' => ['Kicherherz', [
            'Ein Kuss, der in Gelächter endet. Laut Sternenkunde die haltbarste Sorte.',
            'Ihr schaut euch tief in die Augen und müsst nach vier Sekunden losprusten. Romantik mit Schluckauf.',
        ]],
        'verliebtheit+geborgenheit' => ['Herzensnest', [
            'Verliebt wie am Anfang, bequem wie nach tausend Abenden. Andere suchen das ein Leben lang.',
            'Kerze an, Füße warm, Kopf an Schulter. Der Rest der Welt kann eine Nachricht hinterlassen.',
        ]],
        'verliebtheit+abenteuerlust' => ['Kussexpedition', [
            'Auftrag: ein Kuss an einem Ort, an dem ihr noch nie geküsst habt. Der Keller zählt.',
            'Ihr brecht auf ins Unbekannte und kommt genau bis zur nächsten Parkbank. Hat sich gelohnt.',
        ]],
        'verliebtheit+uebermut' => ['Knutschalarm', [
            'Sirenen, rote Ohren, klopfende Herzen. Bitte das Treppenhaus räumen, hier wird geknutscht.',
            'Einer fängt an, beide machen weiter. Die Pizza wird heute vermutlich kalt.',
        ]],
        'verliebtheit+sehnsucht' => ['Mondscheinpost', [
            'Schreibt euch heute eine Nachricht, auch wenn ihr im selben Zimmer sitzt. Gerade dann.',
            'Sehnsucht nach jemandem, der direkt danebensitzt. Hoffnungsloser Fall, und zwar ein schöner.',
        ]],
        'verliebtheit+stolz' => ['Angeberliebe', [
            'Ihr findet euch gegenseitig großartig und habt leider beide recht.',
            'Heute dürft ihr mit eurem Fang angeben. Beim Bäcker, an der Ampel, notfalls vor dem Spiegel.',
        ]],
        'verliebtheit+gelassenheit' => ['Dauerglühen', [
            'Kein Strohfeuer, sondern Kachelofen. Brennt ruhig, hält die ganze Nacht, will nur ab und zu ein Scheit.',
            'Ihr müsst euch nichts mehr beweisen. Ihr macht es trotzdem, und zwar mit Blumen.',
        ]],
        'lachlust+lachlust' => ['Lachflash', [
            'Einer gluckst, der andere kippt um. Erklären könnt ihr es später keinem.',
            'Nicht ansehen. Wer den anderen jetzt ansieht, verliert. Zu spät.',
        ]],
        'lachlust+geborgenheit' => ['Kicherkissen', [
            'Eigentlich wolltet ihr schlafen. Dann hat einer „Psst“ gesagt.',
            'Unter eurer Decke ist es warm, dunkel und erstaunlich albern.',
        ]],
        'lachlust+abenteuerlust' => ['Quatschsafari', [
            'Ihr geht nur kurz einkaufen und kommt mit einer Geschichte zurück, die euch keiner glaubt.',
            'Verlaufen, nass geworden, Tränen gelacht. Beste Route seit Langem.',
        ]],
        'lachlust+uebermut' => ['Blödelsturm', [
            'Unwetterwarnung für euer Wohnzimmer. Möbel sichern, Nachbarn informieren, Kissen bereithalten.',
            'Zwei Erwachsene, null Aufsicht. Die Sterne schauen zu und machen sich Notizen.',
        ]],
        'lachlust+sehnsucht' => ['Weißt-du-noch', [
            'Dieser eine Abend damals. Ihr wisst genau, welcher. Einer erzählt, der andere lacht schon.',
            'Holt die alten Fotos raus. Allein die Frisuren tragen euch durch den Abend.',
        ]],
        'lachlust+stolz' => ['Siegertänzchen', [
            'Spülmaschine in einem Rutsch eingeräumt. Das verlangt nach Musik und einer Ehrenrunde um den Küchentisch.',
            'Ihr feiert heute auch die kleinen Siege. Den Parkplatz vor der Tür zum Beispiel. Mit Choreografie.',
        ]],
        'lachlust+gelassenheit' => ['Schmunzelsofa', [
            'Nichts vor, nichts nötig, alles lustig. Ein Abend wie ein gut eingesessenes Polster.',
            'Ihr sitzt da und grinst. Von außen wirkt das verdächtig, von innen ist es herrlich.',
        ]],
        'geborgenheit+geborgenheit' => ['Deckenburg', [
            'Zugbrücke hoch, Kekse rein. Besuch nur nach Voranmeldung und mit Schokolade.',
            'Doppelte Portion Nest. Wer jetzt aufsteht, muss auf dem Rückweg etwas mitbringen.',
        ]],
        'geborgenheit+abenteuerlust' => ['Zeltgeflüster', [
            'Draußen raschelt etwas. Vermutlich ein Igel. Vorsichtshalber rückt ihr enger zusammen.',
            'Die Welt entdecken, aber bitte mit Wärmflasche. Ihr habt das Reisen verstanden.',
        ]],
        'geborgenheit+uebermut' => ['Kissenschlacht', [
            'Regel eins: nicht ins Gesicht. Regel zwei: Regel eins gilt nicht für Daunen.',
            'Erst Krawall, dann Kuscheln. Ihr kennt die Reihenfolge und überspringt nie den zweiten Teil.',
        ]],
        'geborgenheit+sehnsucht' => ['Heimkommglück', [
            'Der Schlüssel im Schloss, das „Na, du“ im Flur. Mehr Feuerwerk braucht ein Dienstag nicht.',
            'Weggehen ist am schönsten, wenn zu Hause einer das Licht anlässt.',
        ]],
        'geborgenheit+stolz' => ['Burgfrieden', [
            'Ihr haltet zusammen wie Mörtel. Zugbrücke, Wappen und Keksdose sind gemeinsamer Besitz.',
            'Was drinnen passiert, bleibt drinnen. Draußen erzählt ihr die glänzende Fassung.',
        ]],
        'geborgenheit+gelassenheit' => ['Winterschlaf', [
            'Bitte erst im März wecken. Oder wenn die Waffeln fertig sind, je nachdem, was früher eintritt.',
            'Zwei Murmeltiere, ein Bau. Der Wecker wurde einstimmig überstimmt.',
        ]],
        'abenteuerlust+abenteuerlust' => ['Gipfelfieber', [
            'Zwei Leute, ein Rucksack, kein Plan B. Oben gibt es Brote und einen Kuss mit Aussicht.',
            'Sagt heute zu etwas Ja, bei dem ihr sonst „mal schauen“ sagt.',
        ]],
        'abenteuerlust+uebermut' => ['Schnapsidee', [
            'Klingt unvernünftig, kostet kaum was und wird in zehn Jahren noch erzählt. Macht es.',
            'Einer hat die Idee, der andere hat schon die Schuhe an. So fangen eure besten Geschichten an.',
        ]],
        'abenteuerlust+sehnsucht' => ['Fernweh', [
            'Karte ausbreiten, Augen zu, Finger drauf. Falls es ein See ist: Badesachen.',
            'Ihr wollt beide weg, aber auf keinen Fall ohne einander.',
        ]],
        'abenteuerlust+stolz' => ['Heldenreise', [
            'Ihr habt schon ganz andere Sachen geschafft. Das Regal zum Beispiel. Es steht noch.',
            'Drache, Wüste, Möbelhaus am Samstag: Zu zweit fürchtet ihr nichts.',
        ]],
        'abenteuerlust+gelassenheit' => ['Bummelzug', [
            'Das Ziel ist schön, aber der Speisewagen ist schöner. Ihr nehmt den langsamen.',
            'Umweg? Gern. Eis unterwegs? Sowieso. Ankommen könnt ihr immer noch.',
        ]],
        'uebermut+uebermut' => ['Konfettikanone', [
            'Doppelter Übermut, einfache Wohnung. Bitte vorher die Vase wegstellen.',
            'Ihr seid heute zusammen ungefähr neun Jahre alt. Genießt es, die Vernunft kommt von allein zurück.',
        ]],
        'uebermut+sehnsucht' => ['Küchentanz', [
            'Licht aus, Kühlschrank auf, Lieblingslied an. Drei Minuten reichen für einen ganzen Abend.',
            'Ein bisschen wild, ein bisschen wehmütig. Barfuß auf Fliesen geht beides gleichzeitig.',
        ]],
        'uebermut+stolz' => ['Pfauentanz', [
            'Beide wollen heute glänzen. Gut, dass der Flur breit genug für zwei Auftritte ist.',
            'Einer schlägt ein Rad, der andere klatscht. Danach wird getauscht.',
        ]],
        'uebermut+gelassenheit' => ['Hängemattensalto', [
            'Einer will schaukeln, der andere liegen. Physikalisch geht beides, bis einer unten liegt.',
            'Völlig entspannt Unsinn machen ist eine Kunst. Ihr habt die Meisterprüfung.',
        ]],
        'sehnsucht+sehnsucht' => ['Mondsucht', [
            'Ihr denkt gerade beide dasselbe und schaut beide so, als wäre nichts.',
            'Zwei Sehnsüchte treffen sich auf halbem Weg. Der halbe Weg ist meistens das Sofa.',
        ]],
        'sehnsucht+stolz' => ['Trotzvermissen', [
            '„Ich hab dich gar nicht vermisst.“ Gesagt im Pullover des anderen.',
            'Keiner gibt es zu, beide haben aufs Handy geschaut. Die Sterne werten unentschieden.',
        ]],
        'sehnsucht+gelassenheit' => ['Sternegucken', [
            'Kopf in den Nacken, Hand in die Hand. Reden könnt ihr später.',
            'Der Große Wagen parkt heute direkt über euch. Er wartet, bis ihr so weit seid.',
        ]],
        'stolz+stolz' => ['Gipfeltreffen', [
            'Zwei Sturköpfe, beide stolz, beide im Recht. Das Protokoll vermerkt: Einigung durch Kuss.',
            'Ihr seid beide großartig. Schwierig ist nur, dass ihr es wisst.',
        ]],
        'stolz+gelassenheit' => ['Königsruhe', [
            'Krone ab, Füße hoch. Regiert wird morgen wieder.',
            'Ihr habt euch das verdient. Was genau, ist egal. Verdient ist verdient.',
        ]],
        'gelassenheit+gelassenheit' => ['Seelenbaumeln', [
            'Nichts muss, alles darf, einer holt noch Tee.',
            'So ruhig, dass man euch beim Zufriedensein zuhören kann.',
        ]],
    ];

    /** Duett-Schlüssel, unabhängig davon, wer welches Gefühl gewählt hat. */
    public static function duettKey(string $x, string $y): string
    {
        $i = array_search($x, self::GEFUEHLE, true);
        $j = array_search($y, self::GEFUEHLE, true);

        return $i <= $j ? "$x+$y" : "$y+$x";
    }
}
