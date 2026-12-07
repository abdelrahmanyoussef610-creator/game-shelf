/* The shelf's content and its name. This file is the only thing that changes when either changes.
 *
 * The page reads window.SHELF.blocks and draws them in order. To add something:
 *   - another game: push an item into a "games" block's items array
 *   - another whole block: push an object into blocks
 *     (kinds: "stats", "games", "versus", "trophyTotal", "slot", "note")
 * shelf.html, shelf.css and shelf.js do not have to be touched for any of that.
 *
 * Every game carries the same five things:
 *   trophies   {total, earned} - total is the game's own trophy list, earned is his count.
 *              The percentage is computed from them (earned / total) and never stored.
 *              earned: null means he has not given his count: the card shows the total and
 *              says earned is not recorded, and prints no percentage. Never guess it.
 *
 *              Totals, each from the game's trophy list on PlayStation (TrueTrophies), counting
 *              the content the game ships with and leaving out paid expansions:
 *                79  Marvel's Spider-Man Remastered  (base 51 + the DLC chapters the Remastered
 *                     edition includes) truetrophies.com/game/Marvels-SpiderMan-Remastered/trophies
 *                50  Spider-Man: Miles Morales        truetrophies.com/game/SpiderMan-Miles-Morales/trophies
 *                52  Red Dead Redemption 2            truetrophies.com/game/Red-Dead-Redemption-2/trophies
 *                78  Grand Theft Auto V               truetrophies.com/game/Grand-Theft-Auto-V/trophies
 *                     (base 51 + the three free online updates)
 *                48  Call of Duty: Black Ops 3        truetrophies.com/game/Call-of-Duty-Black-Ops-III/trophies
 *                     (base only; its five paid packs are left out)
 *                47  EA FC 27                         truetrophies.com/game/EA-SPORTS-FC-27/trophies
 *                44  EA FC 26                         truetrophies.com/game/EA-SPORTS-FC-26/trophies
 *                46  Fortnite                         truetrophies.com/game/Fortnite/trophies
 *                36  Rocket League                    truetrophies.com/game/Rocket-League/trophies
 *                     (base only; its nine paid packs are left out)
 *                26  Asphalt Legends Unite           truetrophies.com/game/Asphalt-Legends-Unite/trophies
 *                     (base 21 + the free Tournaments update)
 *   stuck      {ar, en} where he stopped, so he can go straight back. null = not recorded.
 *   rating     1-10, his own mark. null = not rated. The games are drawn in rating order.
 *   hours      hours played, a whole number. null = not recorded.
 *   vsKareem   {earned, total} Kareem's trophy counts for the same game, or null.
 *              null = waiting on Kareem. Nothing is filled in for him.
 *
 * gamePercent is the game's own tracker (story + DLC) and is separate from the trophies.
 * detail is one short line under the title. next is what comes after this one.
 */
window.SHELF = {
  /* The site's name, in one place. Change these two strings and the header, the browser title
     and the footer all follow; nothing else has to be touched. */
  name: { ar: "رف الألعاب", en: "The game shelf" },

  blocks: [
    { kind: "stats", id: "stats" },

    {
      kind: "games",
      id: "ps5",
      title: { ar: "على الرف", en: "On the shelf" },
      sub: {
        ar: "عشر ألعاب، كلها على البلايستيشن. تحت كل واحدة: تروفياتها، ووقفت فين، وتقييمك، وساعات اللعب.",
        en: "Ten games, all on the PlayStation. Under each one: its trophies, where you stopped, your mark, and the hours played."
      },
      sortNote: {
        ar: "مرتّبة بتقييمك، الأعلى الأول. اللي من غير تقييم بيقعد في آخر القايمة.",
        en: "Ordered by your mark, highest first. Unrated games sit at the end."
      },
      items: [
        {
          name: { ar: "سبايدر-مان (النسخة المعادة)", en: "Spider-Man (Remastered)" },
          state: "done",
          trophies: { total: 79, earned: null },
          gamePercent: 100,
          detail: { ar: "القصة والإضافات، ١ ديسمبر ٢٠٢٦", en: "Story and DLC, 1 December 2026" },
          stuck: null,
          rating: null,
          hours: null,
          vsKareem: null,
          next: { ar: "مفيش، خلصتها", en: "Nothing, it is finished" }
        },
        {
          name: { ar: "سبايدر-مان: مايلز موراليس", en: "Spider-Man: Miles Morales" },
          trophies: { total: 50, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "ريد ديد ريدمبشن ٢", en: "Red Dead Redemption 2" },
          trophies: { total: 52, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "جي تي إيه ٥", en: "Grand Theft Auto V" },
          trophies: { total: 78, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "كول أوف ديوتي: بلاك أوبس ٣", en: "Call of Duty: Black Ops 3" },
          trophies: { total: 48, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "إي إيه إف سي ٢٧ نسخة ألتيميت", en: "EA FC 27 Ultimate Edition" },
          trophies: { total: 47, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "إي إيه إف سي ٢٦", en: "EA FC 26" },
          trophies: { total: 44, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "فورتنايت", en: "Fortnite" },
          trophies: { total: 46, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "روكيت ليج", en: "Rocket League" },
          trophies: { total: 36, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "أسفلت ليجندز", en: "Asphalt Legends" },
          trophies: { total: 26, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        }
      ]
    },

    {
      kind: "versus",
      id: "versus",
      title: { ar: "أنا وكريم", en: "Me and Kareem" },
      body: {
        ar: "مين وصل أبعد في كل لعبة، بنفس النسبة اللي بتطلع من التروفيات. أرقام كريم لسه ما وصلتش، فمكانها هنا فاضي لحد ما تيجي.",
        en: "Who got further in each game, by the same percentage the trophies give. Kareem's numbers are not in yet, so his side stays empty until they arrive."
      },
      waiting: { ar: "مستني أرقام كريم", en: "Waiting on Kareem" },
      empty: { ar: "لسه مفيش لعبة فيها أرقام من الاتنين.", en: "No game has both sides' numbers yet." }
    },

    {
      kind: "trophyTotal",
      id: "trophy-total",
      title: { ar: "التروفيات كلها", en: "All the trophies" },
      body: {
        ar: "ده مجموع تروفيات الألعاب العشرة زي ما هي في قوايمها. اللي خدته أنا بيتحط فوقه أول ما توصل أرقامه، والنسبة تطلع بالقسمة ساعتها.",
        en: "This is every game's own list added together. What I have earned goes over it once the counts arrive, and the percentage comes out of that division."
      },
      empty: { ar: "مفيش أرقام تروفيات مسجّلة بعد.", en: "No trophy counts recorded yet." }
    },

    {
      kind: "slot",
      id: "next",
      title: { ar: "اللي جاي", en: "Next up" },
      empty: {
        ar: "لسه مفيش لعبة محدّدة كالتالي. أول ما تختار، تتحط هنا.",
        en: "No game picked as the next one yet. When you pick it, it goes here."
      },
      text: null
    },

    {
      kind: "note",
      id: "how",
      title: { ar: "من فين الأرقام", en: "Where the numbers come from" },
      body: {
        ar: "الشرطة (—) معناها لسه ما اتسجّلش، مش صفر. عدد تروفيات كل لعبة هو عدد تروفياتها في قايمتها على البلايستيشن، من غير حزم الإضافات المدفوعة. أما اللي خدته أنا، وساعات اللعب، وتقييمي، فدول من عندي، والنسبة بتطلع بالقسمة أول ما توصل أرقامي. أي خانة لسه فاضية بتفضل شرطة لحد ما تتقال.",
        en: "A dash (—) means not logged yet, not zero. Each game's trophy total is the count on its own PlayStation trophy list, without paid expansion packs. What I have earned, the hours played and my mark come from me, and the percentage comes out of a division once those counts arrive. A field stays a dash until it is given."
      }
    },

    {
      kind: "note",
      id: "none",
      title: { ar: "من غير شراء", en: "No buying here" },
      body: {
        ar: "مفيش في الصفحة دي أسعار ولا روابط متجر ولا حاجة للبيع. الرف للّي عندي، وبس.",
        en: "This page has no prices, no store links and nothing for sale. The shelf is what I own, and nothing else."
      }
    }
  ]
};
