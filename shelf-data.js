/* The shelf's content and its name. This file is the only thing that changes when either changes.
 *
 * The page reads window.SHELF.blocks and draws them in order. To add something:
 *   - another game: push an item into a "games" block's items array
 *   - another whole block: push an object into blocks
 *     (kinds: "stats", "accountTotal", "games", "versus", "slot", "note", "news")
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
      kind: "accountTotal",
      id: "account",
      title: { ar: "إجمالي حسابي", en: "My account total" },
      label: { ar: "تروفي في الإجمالي", en: "trophies in all" },
      total: 33,
      breakdown: [
        { ar: "بلاتينيوم", en: "Platinum", n: 0 },
        { ar: "ذهبي", en: "Gold", n: 1 },
        { ar: "فضي", en: "Silver", n: 3 },
        { ar: "برونزي", en: "Bronze", n: 29 }
      ],
      note: {
        ar: "الرقم ده من حساب البلايستيشن نفسه، زي ما هو فوق قايمة التروفيات. أرقام كل لعبة تحت من شاشتها.",
        en: "This is the PlayStation account's own number, as it stands at the top of the trophy list. Each game's number below comes from its own screen."
      }
    },

    {
      kind: "games",
      id: "ps5",
      title: { ar: "على الرف", en: "On the shelf" },
      sub: {
        ar: "كل ألعابي على البلايستيشن. تحت كل واحدة: تروفياتها، ووقفت فين، وتقييمك، وساعات اللعب.",
        en: "Every game I have on the PlayStation. Under each one: its trophies, where you stopped, your mark, and the hours played."
      },
      sortNote: {
        ar: "مرتّبة بتقييمك، الأعلى الأول. اللي من غير تقييم بيقعد في آخر القايمة.",
        en: "Ordered by your mark, highest first. Unrated games sit at the end."
      },
      items: [
        {
          name: { ar: "سبايدر-مان (النسخة المعادة)", en: "Spider-Man (Remastered)" },
          trophies: { total: 79, earned: 70 },
          detail: { ar: "القصة والإضافات، ١ ديسمبر ٢٠٢٦", en: "Story and DLC, 1 December 2026" },
          stuck: null,
          rating: null,
          hours: null,
          vsKareem: null,
          next: { ar: "مفيش، خلصتها", en: "Nothing, it is finished" }
        },
        {
          name: { ar: "سبايدر-مان: مايلز موراليس", en: "Spider-Man: Miles Morales" },
          trophies: { total: 50, earned: 8 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "ريد ديد ريدمبشن ٢", en: "Red Dead Redemption 2" },
          trophies: { total: 52, earned: 2 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "جي تي إيه ٥", en: "Grand Theft Auto V" },
          trophies: { total: 78, earned: 3 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "كول أوف ديوتي: بلاك أوبس ٣", en: "Call of Duty: Black Ops 3" },
          trophies: { total: 48, earned: 5 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "إي إيه إف سي ٢٧ نسخة ألتيميت", en: "EA FC 27 Ultimate Edition" },
          trophies: { total: 47, earned: 0 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "إي إيه إف سي ٢٦", en: "EA FC 26" },
          trophies: { total: 44, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "فورتنايت", en: "Fortnite" },
          trophies: { total: 46, earned: 0 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "روكيت ليج", en: "Rocket League" },
          trophies: { total: 36, earned: 15 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "أسفلت ليجندز", en: "Asphalt Legends" },
          trophies: { total: 26, earned: null }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "كول أوف ديوتي: بلاك أوبس ٢", en: "Call of Duty: Black Ops II" },
          trophies: { total: null, earned: 5 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "أبيكس ليجندز", en: "Apex Legends" },
          trophies: { total: null, earned: 2 }, gamePercent: null, detail: null,
          stuck: null, rating: null, hours: null, vsKareem: null, next: null
        },
        {
          name: { ar: "أسترو بلاي روم", en: "Astro's Playroom" },
          trophies: { total: null, earned: 0 }, gamePercent: null, detail: null,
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
        ar: "الشرطة (—) معناها لسه ما اتسجّلش، مش صفر. رقم الإجمالي فوق هو رقم حساب البلايستيشن نفسه. عدد تروفيات كل لعبة، لما يبان، هو عدد قايمتها على البلايستيشن من غير حزم الإضافات المدفوعة؛ واللعبة اللي اتسجّل فيها اللي خدته بس بتظهر بعددها لوحده. ساعات اللعب وتقييمي من عندي.",
        en: "A dash (—) means not logged yet, not zero. The total at the top is the PlayStation account's own number. Each game's trophy total, where it shows, is the count on its own PlayStation trophy list without paid expansion packs; a game with only its earned count recorded shows that count alone. The hours played and my mark come from me."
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
    },

    {
      kind: "news",
      id: "news",
      title: { ar: "آخر أخبار البلايستيشن", en: "Latest PlayStation news" },
      note: {
        ar: "من مدونة بلايستيشن، وبوش سكوير، وجيماتسو، ويوروجيمر. بتتحدث لوحدها.",
        en: "From the PlayStation Blog, Push Square, Gematsu and Eurogamer. It refreshes on its own."
      }
    }
  ]
};
