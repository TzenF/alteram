# Terms of the feeds

> What each followed outlet says about the reuse of its feed, read on **23/12/2026**. It decides what the online demo
> republishes. This is the reading of a developer, not legal advice.

Alteram itself is a feed reader, run by its reader on their own computer. The **online demo** is another thing: it shows
headlines to the public. It never shows an excerpt, always names the outlet and links to its article, carries no advertising
and earns nothing.

**The rule.** When the terms name the feeds, or public listing, and keep them for private use, the demo leaves out the
headline and the link to the article. The outlet still counts in the coverage: that it ran the story is a fact, and
removing it would make "who covers what" false. The list is in `backend/app/commands/withheld.py`.

**What stays open.** Many sites allow only "personal use" of their whole content without a word on their feeds. The demo
keeps their headlines: a headline with a link to the article is a very short extract, but a stricter reading is possible. An outlet
that asks to be left out is added to the list.

| Terms | Outlets | In the demo |
|---|---|---|
| Feeds kept for private use, or public listing forbidden | 17 | counted, headlines left out |
| Reuse of the feeds allowed, with conditions | 21 | headlines shown |
| Personal use or prior agreement for the site, feeds not named | 41 | headlines shown |
| Pages read, no rule found | 37 | headlines shown |
| Not read: page refused to automated readers, or not found | 22 | headlines shown |

## Headlines left out

| Outlet | What its terms say | Page |
|---|---|---|
| Aeon | Feeds: personal, non-commercial use by individuals | [terms](https://aeon.co/terms-of-use) |
| ANSA | Feeds: non-commercial, and displayed in feed readers only | [terms](https://www.ansa.it/sito/static/ansa_rss.html) |
| Challenges | Private, non-collective use; the feeds are named | [terms](https://www.challenges.fr/page/cgv-cgu) |
| Grist | Feeds: private, non-commercial use only | [terms](https://grist.org/terms/) |
| Konbini | No systematic public listing of its content, deep links included | [terms](https://www.konbini.com/cgu/) |
| L'Équipe | No communication to the public without a written agreement; the feeds are named | [terms](https://www.lequipe.fr/Page/Conditions-generales-d-utilisation-du-site/1183905) |
| Le Figaro | No redistribution without agreement; the feeds are named | [terms](https://mentions-legales.lefigaro.fr/le-figaro/cgu-figaro) |
| Le Parisien | Feeds: personal, private, non-collective, non-commercial use | [terms](https://www.leparisien.fr/cgu/) |
| Ouest-France | Feeds: personal, private, non-collective use; anything else needs an agreement or a fee | [terms](https://www.ouest-france.fr/services/rss/) |
| Polygon | Personal, non-commercial use; the terms cover the feeds | [terms](https://www.valnetinc.com/en/terms-of-use) |
| Sciences et Avenir | Private, non-collective use; the feeds are named | [terms](https://www.sciencesetavenir.fr/page/cgv-cgu) |
| Siècle Digital | Feeds: private use only, no display on another site | [terms](https://siecledigital.fr/mentions-legales/) |
| The Hindu | No display for commercial or public purposes; the feeds are named | [terms](https://www.thehindugroup.com/termsofuse.html) |
| The Irish Times | Personal, non-commercial use; the terms cover the feeds | [terms](https://www.irishtimes.com/policy-and-terms/terms-conditions/) |
| The Straits Times | Personal, non-commercial use; the terms cover the feeds | [terms](https://www.sph.com.sg/tnc/website) |
| The Sydney Morning Herald | Feeds: personal use, in news readers only | [terms](https://www.smh.com.au/rssheadlines) |
| The Times of India | Feeds: personal use; no publication, display or aggregation | [terms](https://timesofindia.indiatimes.com/rss.cms) |

## Reuse allowed, with conditions

| Outlet | What its terms say | Page |
|---|---|---|
| Balkan Insight | Display on a website or a blog allowed | [terms](https://balkaninsight.com/rss-feeds/) |
| Bangkok Post | Republication of the headline, the summary and the link allowed | [terms](https://www.bangkokpost.com/terms) |
| Basta! | Creative Commons: attribution, non-commercial, no change | [terms](https://basta.media/conditions-generales-d-utilisation) |
| Billboard | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| Carbon Brief | Creative Commons, linked from the site: attribution, non-commercial, no change | [terms](https://creativecommons.org/licenses/by-nc-nd/4.0/legalcode) |
| CBC News | Display on a blog or another interface allowed; commercial use on request | [terms](https://www.cbc.ca/rss/) |
| Deadline | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| Fox News | Personal, non-commercial use, in readers and blogs | [terms](https://www.foxnews.com/story/foxnews-com-rss-feeds) |
| IndieWire | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| KFF Health News | Creative Commons: attribution, non-commercial, no change | [terms](https://kffhealthnews.org/syndication/) |
| NPR | Display of headlines and links on a personal site allowed, with attribution | [terms](https://www.npr.org/about-npr/179876898/terms-of-use) |
| Numerama | Feeds may be reproduced freely | [terms](https://www.numerama.com/mentions-legales/) |
| Rolling Stone | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| TechCrunch | Display allowed, with attribution and a link to the article | [terms](https://techcrunch.com/rss-terms-of-use/) |
| The Conversation | Creative Commons: attribution, no change | [terms](https://theconversation.com/fr/republishing-guidelines) |
| The Conversation (FR) | Creative Commons: attribution, no change | [terms](https://theconversation.com/fr/republishing-guidelines) |
| The Hollywood Reporter | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| The Verge | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| The Washington Post | Feeds offered for personal use and for other forms of distribution | [terms](https://www.washingtonpost.com/discussions/2021/01/01/rss-terms-service/) |
| Variety | No advertising or branding added to the feeds, no commercial or promotional reuse | [terms](https://www.pmc.com/terms-of-use) |
| Wired | The page offers to add a feed to a site; the group's general terms say personal use | [terms](https://www.wired.com/about/rss-feeds/) |

## Personal use of the site, feeds not named

20 Minutes, Al Jazeera, AlloCiné, Alternatives Économiques, Ars Technica, Canard PC, CBS News, Cineuropa, CNBC,
Connaissance des Arts, Daily Maverick, Dawn, ESPN, franceinfo, Gamekult, Jeune Afrique, Kotaku, La Tribune, La Vie des
idées, Le Grand Continent, Le Journal des Arts, Le Temps, Libération, Livres Hebdo, Mediapart, NME, Pitchfork,
Politico Europe, Publishers Weekly, Quanta Magazine, RFI, RMC Sport, RTS, Slate (FR), South China Morning Post, STAT,
The Art Newspaper, The Hill, The Register, TSA, Écran Large.

## Pages read, no rule found

A page may have been missed: a script followed at most four links from each home page, by their address or label.

01net, 404 Media, BBC News, Bon Pote, Buenos Aires Times, CNRS Le journal, Courrier international, DW, France 24 (EN),
France 24 (FR), Futura, Haaretz, Hespress (FR), Hong Kong Free Press, L'Humanité, Le Devoir, Le Monde, Meduza,
MercoPress, Middle East Eye, MIT Technology Review, Next, Philosophie magazine, Premium Times, Rappler, RTÉ, Sky
Sports, Space.com, The Independent, The Korea Herald, The Moscow Times, Télérama, Ukrainska Pravda, Usbek & Rica,
Valeurs actuelles, Vert, Vox.

## Not read

**14 refused the script** (error 403 or 406), and nothing was done to get around it: they have to be read by hand.

Artnet News, Eurogamer, Financial Times, jeuxvideo.com, New Scientist, Politico, Rock Paper Shotgun, Science News, Sky
News, The Atlantic, The Guardian, The Japan Times, The New Humanitarian, The New York Times.

**8 have no link to their terms that the script could find:**

El País (English), Inside Climate News, Literary Hub, Notes from Poland, Radio-Canada, Stereogum, StreetPress, The
Kyiv Independent.
