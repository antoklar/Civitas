// Shared lists of officials that no live data source provides: the
// national executive branch, each state's executives, the Supreme Court and
// state high courts. Used by the homepage and the dashboard.
// Classic script: these top-level consts are visible to later scripts.
// Keep the Supreme Court roster in step with JUSTICES in api/courts.js.
const NATIONAL_STATIC = {
  president: { name: 'Donald J. Trump', office: 'President of the United States', party: 'Republican' },
  vicePresident: { name: 'JD Vance', office: 'Vice President of the United States', party: 'Republican' },
  cabinet: [
    { name: 'Marco Rubio', office: 'Secretary of State', party: 'Republican' },
    { name: 'Scott Bessent', office: 'Secretary of the Treasury', party: 'Republican' },
    { name: 'Pete Hegseth', office: 'Secretary of Defense', party: 'Republican' },
    { name: 'Todd Blanche', office: 'Attorney General', party: 'Republican' },
    { name: 'Doug Burgum', office: 'Secretary of the Interior', party: 'Republican' },
    { name: 'Brooke Rollins', office: 'Secretary of Agriculture', party: 'Republican' },
    { name: 'Howard Lutnick', office: 'Secretary of Commerce', party: 'Republican' },
    { name: 'Keith Sonderling', office: 'Secretary of Labor (Acting)', party: 'Republican' },
    { name: 'Robert F. Kennedy Jr.', office: 'Secretary of Health and Human Services', party: 'Republican' },
    { name: 'Scott Turner', office: 'Secretary of Housing and Urban Development', party: 'Republican' },
    { name: 'Sean Duffy', office: 'Secretary of Transportation', party: 'Republican' },
    { name: 'Chris Wright', office: 'Secretary of Energy', party: 'Republican' },
    { name: 'Linda McMahon', office: 'Secretary of Education', party: 'Republican' },
    { name: 'Doug Collins', office: 'Secretary of Veterans Affairs', party: 'Republican' },
    { name: 'Markwayne Mullin', office: 'Secretary of Homeland Security', party: 'Republican' },
  ],
};

const STATE_EXECS = {
  AL: { governor:{name:'Kay Ivey',party:'Republican'}, ltGovernor:{name:'Will Ainsworth',party:'Republican'}, attorneyGeneral:{name:'Steve Marshall',party:'Republican'} },
  AK: { governor:{name:'Mike Dunleavy',party:'Republican'}, ltGovernor:{name:'Nancy Dahlstrom',party:'Republican'}, attorneyGeneral:{name:'Cori Mills',party:'Republican'} },
  AZ: { governor:{name:'Katie Hobbs',party:'Democratic'}, attorneyGeneral:{name:'Kris Mayes',party:'Democratic'} },
  AR: { governor:{name:'Sarah Huckabee Sanders',party:'Republican'}, ltGovernor:{name:'Leslie Rutledge',party:'Republican'}, attorneyGeneral:{name:'Tim Griffin',party:'Republican'} },
  CA: { governor:{name:'Gavin Newsom',party:'Democratic'}, ltGovernor:{name:'Eleni Kounalakis',party:'Democratic'}, attorneyGeneral:{name:'Rob Bonta',party:'Democratic'} },
  CO: { governor:{name:'Jared Polis',party:'Democratic'}, ltGovernor:{name:'Dianne Primavera',party:'Democratic'}, attorneyGeneral:{name:'Phil Weiser',party:'Democratic'} },
  CT: { governor:{name:'Ned Lamont',party:'Democratic'}, ltGovernor:{name:'Susan Bysiewicz',party:'Democratic'}, attorneyGeneral:{name:'William Tong',party:'Democratic'} },
  DE: { governor:{name:'Matt Meyer',party:'Democratic'}, ltGovernor:{name:'Kyle Evans Gay',party:'Democratic'}, attorneyGeneral:{name:'Kathy Jennings',party:'Democratic'} },
  FL: { governor:{name:'Ron DeSantis',party:'Republican'}, ltGovernor:{name:'Jay Collins',party:'Republican'}, attorneyGeneral:{name:'James Uthmeier',party:'Republican'} },
  GA: { governor:{name:'Brian Kemp',party:'Republican'}, ltGovernor:{name:'Burt Jones',party:'Republican'}, attorneyGeneral:{name:'Chris Carr',party:'Republican'} },
  HI: { governor:{name:'Josh Green',party:'Democratic'}, ltGovernor:{name:'Sylvia Luke',party:'Democratic'}, attorneyGeneral:{name:'Anne Lopez',party:'Democratic'} },
  ID: { governor:{name:'Brad Little',party:'Republican'}, ltGovernor:{name:'Scott Bedke',party:'Republican'}, attorneyGeneral:{name:'Raúl Labrador',party:'Republican'} },
  IL: { governor:{name:'JB Pritzker',party:'Democratic'}, ltGovernor:{name:'Juliana Stratton',party:'Democratic'}, attorneyGeneral:{name:'Kwame Raoul',party:'Democratic'} },
  IN: { governor:{name:'Mike Braun',party:'Republican'}, ltGovernor:{name:'Micah Beckwith',party:'Republican'}, attorneyGeneral:{name:'Todd Rokita',party:'Republican'} },
  IA: { governor:{name:'Kim Reynolds',party:'Republican'}, ltGovernor:{name:'Chris Cournoyer',party:'Republican'}, attorneyGeneral:{name:'Brenna Bird',party:'Republican'} },
  KS: { governor:{name:'Laura Kelly',party:'Democratic'}, ltGovernor:{name:'David Toland',party:'Democratic'}, attorneyGeneral:{name:'Kris Kobach',party:'Republican'} },
  KY: { governor:{name:'Andy Beshear',party:'Democratic'}, ltGovernor:{name:'Jacqueline Coleman',party:'Democratic'}, attorneyGeneral:{name:'Russell Coleman',party:'Republican'} },
  LA: { governor:{name:'Jeff Landry',party:'Republican'}, ltGovernor:{name:'Billy Nungesser',party:'Republican'}, attorneyGeneral:{name:'Liz Murrill',party:'Republican'} },
  ME: { governor:{name:'Janet Mills',party:'Democratic'}, attorneyGeneral:{name:'Aaron Frey',party:'Democratic'} },
  MD: { governor:{name:'Wes Moore',party:'Democratic'}, ltGovernor:{name:'Aruna Miller',party:'Democratic'}, attorneyGeneral:{name:'Anthony Brown',party:'Democratic'} },
  MA: { governor:{name:'Maura Healey',party:'Democratic'}, ltGovernor:{name:'Kim Driscoll',party:'Democratic'}, attorneyGeneral:{name:'Andrea Campbell',party:'Democratic'} },
  MI: { governor:{name:'Gretchen Whitmer',party:'Democratic'}, ltGovernor:{name:'Garlin Gilchrist',party:'Democratic'}, attorneyGeneral:{name:'Dana Nessel',party:'Democratic'} },
  MN: { governor:{name:'Tim Walz',party:'Democratic–Farmer–Labor'}, ltGovernor:{name:'Peggy Flanagan',party:'Democratic–Farmer–Labor'}, attorneyGeneral:{name:'Keith Ellison',party:'Democratic–Farmer–Labor'} },
  MS: { governor:{name:'Tate Reeves',party:'Republican'}, ltGovernor:{name:'Delbert Hosemann',party:'Republican'}, attorneyGeneral:{name:'Lynn Fitch',party:'Republican'} },
  MO: { governor:{name:'Mike Kehoe',party:'Republican'}, ltGovernor:{name:'David Wasinger',party:'Republican'}, attorneyGeneral:{name:'Catherine Hanaway',party:'Republican'} },
  MT: { governor:{name:'Greg Gianforte',party:'Republican'}, ltGovernor:{name:'Kristen Juras',party:'Republican'}, attorneyGeneral:{name:'Austin Knudsen',party:'Republican'} },
  NE: { governor:{name:'Jim Pillen',party:'Republican'}, ltGovernor:{name:'Joe Kelly',party:'Republican'}, attorneyGeneral:{name:'Mike Hilgers',party:'Republican'} },
  NV: { governor:{name:'Joe Lombardo',party:'Republican'}, ltGovernor:{name:'Stavros Anthony',party:'Republican'}, attorneyGeneral:{name:'Aaron Ford',party:'Democratic'} },
  NH: { governor:{name:'Kelly Ayotte',party:'Republican'}, attorneyGeneral:{name:'John Formella',party:'Republican'} },
  NJ: { governor:{name:'Mikie Sherrill',party:'Democratic'}, ltGovernor:{name:'Dale Caldwell',party:'Democratic'}, attorneyGeneral:{name:'Jennifer Davenport',party:'Democratic'} },
  NM: { governor:{name:'Michelle Lujan Grisham',party:'Democratic'}, ltGovernor:{name:'Howie Morales',party:'Democratic'}, attorneyGeneral:{name:'Raúl Torrez',party:'Democratic'} },
  NY: { governor:{name:'Kathy Hochul',party:'Democratic'}, ltGovernor:{name:'Antonio Delgado',party:'Democratic'}, attorneyGeneral:{name:'Letitia James',party:'Democratic'} },
  NC: { governor:{name:'Josh Stein',party:'Democratic'}, ltGovernor:{name:'Rachel Hunt',party:'Democratic'}, attorneyGeneral:{name:'Jeff Jackson',party:'Democratic'} },
  ND: { governor:{name:'Kelly Armstrong',party:'Republican'}, ltGovernor:{name:'Michelle Strinden',party:'Republican'}, attorneyGeneral:{name:'Drew Wrigley',party:'Republican'} },
  OH: { governor:{name:'Mike DeWine',party:'Republican'}, ltGovernor:{name:'Jim Tressel',party:'Republican'}, attorneyGeneral:{name:'Andy Wilson',party:'Republican'} },
  OK: { governor:{name:'Kevin Stitt',party:'Republican'}, ltGovernor:{name:'Matt Pinnell',party:'Republican'}, attorneyGeneral:{name:'Gentner Drummond',party:'Republican'} },
  OR: { governor:{name:'Tina Kotek',party:'Democratic'}, attorneyGeneral:{name:'Dan Rayfield',party:'Democratic'} },
  PA: { governor:{name:'Josh Shapiro',party:'Democratic'}, ltGovernor:{name:'Austin Davis',party:'Democratic'}, attorneyGeneral:{name:'Dave Sunday',party:'Republican'} },
  RI: { governor:{name:'Dan McKee',party:'Democratic'}, ltGovernor:{name:'Sabina Matos',party:'Democratic'}, attorneyGeneral:{name:'Peter Neronha',party:'Democratic'} },
  SC: { governor:{name:'Henry McMaster',party:'Republican'}, ltGovernor:{name:'Pamela Evette',party:'Republican'}, attorneyGeneral:{name:'Alan Wilson',party:'Republican'} },
  SD: { governor:{name:'Larry Rhoden',party:'Republican'}, ltGovernor:{name:'Tony Venhuizen',party:'Republican'}, attorneyGeneral:{name:'Marty Jackley',party:'Republican'} },
  TN: { governor:{name:'Bill Lee',party:'Republican'}, attorneyGeneral:{name:'Jonathan Skrmetti',party:'Republican'} },
  TX: { governor:{name:'Greg Abbott',party:'Republican'}, ltGovernor:{name:'Dan Patrick',party:'Republican'}, attorneyGeneral:{name:'Ken Paxton',party:'Republican'} },
  UT: { governor:{name:'Spencer Cox',party:'Republican'}, ltGovernor:{name:'Deidre Henderson',party:'Republican'}, attorneyGeneral:{name:'Derek Brown',party:'Republican'} },
  VT: { governor:{name:'Phil Scott',party:'Republican'}, ltGovernor:{name:'John S. Rodgers',party:'Republican'}, attorneyGeneral:{name:'Charity Clark',party:'Democratic'} },
  VA: { governor:{name:'Abigail Spanberger',party:'Democratic'}, ltGovernor:{name:'Ghazala Hashmi',party:'Democratic'}, attorneyGeneral:{name:'Jay Jones',party:'Democratic'} },
  WA: { governor:{name:'Bob Ferguson',party:'Democratic'}, ltGovernor:{name:'Denny Heck',party:'Democratic'}, attorneyGeneral:{name:'Nick Brown',party:'Democratic'} },
  WV: { governor:{name:'Patrick Morrisey',party:'Republican'}, attorneyGeneral:{name:'JB McCuskey',party:'Republican'} },
  WI: { governor:{name:'Tony Evers',party:'Democratic'}, ltGovernor:{name:'Sara Rodriguez',party:'Democratic'}, attorneyGeneral:{name:'Josh Kaul',party:'Democratic'} },
  WY: { governor:{name:'Mark Gordon',party:'Republican'}, attorneyGeneral:{name:'Keith Kautz',party:'Republican'} },
};

// Source: https://www.supremecourt.gov/about/biographies.aspx (checked 2026-12-29).
// Keep in step with JUSTICES in api/courts.js.
const SUPREME_COURT = [
  { name: 'John G. Roberts, Jr.', title: 'Chief Justice', since: 2005, nominatedBy: 'George W. Bush' },
  { name: 'Clarence Thomas', title: 'Associate Justice', since: 1991, nominatedBy: 'George H. W. Bush' },
  { name: 'Samuel A. Alito, Jr.', title: 'Associate Justice', since: 2006, nominatedBy: 'George W. Bush' },
  { name: 'Sonia Sotomayor', title: 'Associate Justice', since: 2009, nominatedBy: 'Barack Obama' },
  { name: 'Elena Kagan', title: 'Associate Justice', since: 2010, nominatedBy: 'Barack Obama' },
  { name: 'Neil M. Gorsuch', title: 'Associate Justice', since: 2017, nominatedBy: 'Donald J. Trump' },
  { name: 'Brett M. Kavanaugh', title: 'Associate Justice', since: 2018, nominatedBy: 'Donald J. Trump' },
  { name: 'Amy Coney Barrett', title: 'Associate Justice', since: 2020, nominatedBy: 'Donald J. Trump' },
  { name: 'Ketanji Brown Jackson', title: 'Associate Justice', since: 2022, nominatedBy: 'Joseph R. Biden' },
];
// State high courts, linked to official pages (no seeded names, per the
// official-sources rule). Texas judges are elected, so they're on the ballot.
const STATE_COURTS = {
  TX: [
    { name: 'Supreme Court of Texas', officeName: "Texas's highest court for civil cases. A chief justice and eight justices, elected statewide to six-year terms.", badge: 'Elected · On your ballot', url: 'https://www.txcourts.gov/supreme/', sourceUrl: '' },
    { name: 'Texas Court of Criminal Appeals', officeName: "Texas's highest court for criminal cases.", badge: 'Elected · On your ballot', url: 'https://www.txcourts.gov/cca/', sourceUrl: '' },
  ],
};
