/* KTDash: drawings that stand under a rule of Kill Team 2021 that needs a picture. They are our own, never the
   book's (DECISIONS M163, M164; M168 for the Pathfinders). "rules" says which rule has which drawing: "factionid/killteamid/abilityid" as in data/kt21.js.
   The colours are in css/offline.css (.kt-drawing). The app has a copy in kt-app/src/rulesets/kt21/drawings.ts:
   kt-app/tests/kt21-drawings.test.ts holds the two together, and holds the list against the rules. */
window.KT21DRAWINGS = {
 "rules": {
  "TAU/HC/AI": "drone-disc",
  "TAU/PF/AI": "drone-disc"
 },
 "drawings": {
  "drone-disc": "<svg viewBox='0 0 360 272'><text x='180' y='20' text-anchor='middle'>Line of sight is drawn from the disc</text><path class='kt-mark' d='M112 30V104'/><g transform='translate(180 124)'><path d='M-3.5 88V130H3.5V88'/><ellipse cx='0' cy='134' rx='46' ry='7'/><path d='M-18 34H18V40H-18ZM-14 40H14V46H-14ZM-18 46H18V56H-18Z'/><path d='M-86 60H-60V67H-86ZM-86 71H-60V78H-86Z'/><path d='M-62 56H46L58 64V82H22L15 91H-15L-22 82H-62Z'/><path d='M-52 69H8L14 63H46'/><circle cx='32' cy='72' r='5'/><path d='M-70 14V23H-58V29H-36V35H36V29H56V23H70V14Z'/><circle cx='-47' cy='20' r='5.5'/><circle cx='50' cy='19' r='4'/><g transform='translate(-28 -20) rotate(28)'><path d='M-11 4L-6 -22H6L11 4Z'/><path d='M-8 -22H8V-62L4 -66H-4L-8 -62Z'/><path d='M-8 -34H2V-50H8'/><path d='M-2.5 -66V-73H2.5V-66'/></g><g transform='translate(34 -20) rotate(28)'><path d='M-11 4L-6 -22H6L11 4Z'/><path d='M-8 -22H8V-62L4 -66H-4L-8 -62Z'/><path d='M-8 -34H2V-50H8'/><path d='M-2.5 -66V-73H2.5V-66'/></g><path class='kt-disc' d='M-100 0C-70 -22 -35 -32 0 -32S70 -22 100 0L102 8L92 14H-92L-102 8Z'/><path class='kt-mark kt-dash' pathLength='221' d='M0 -32C35 -32 70 -22 100 0L102 8L92 14H0'/><path class='kt-mark kt-dash' pathLength='221' d='M0 -32C35 -32 70 -22 100 0L102 8L92 14H0' transform='scale(-1 1)'/><path d='M-94 1H94'/></g></svg>"
 }
};
