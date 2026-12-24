// Here I Stand: the four periods, the four categories and the 64 cards. The 16 spaces hold from two to six elements each.
// To change a card, edit its line: [name on the card and score sheet, date, a little about it].
// You can add or remove lines: the sheet and deck follow. Then run tools/sim.mjs, which shows how hard each row and column has become.
// `first` / `later` are the bonus points for completing that row or column first / after someone else.
export const PERIODS = [
  { id: 'student', name: 'Student', years: '1483–1505', until: 'up to 1505', first: 9, later: 5, color: '#1f5f99', light: '#e3eef8' },
  { id: 'monk', name: 'Monk', years: '1505–1516', until: 'up to 1516', first: 8, later: 4, color: '#75451c', light: '#f5e9da' },
  { id: 'challenger', name: 'Challenger', years: '1517–1521', until: 'up to 1521', first: 5, later: 3, color: '#a3231d', light: '#fae5e2' },
  { id: 'reformer', name: 'Reformer', years: '1521–1546', until: 'up to 1546', first: 5, later: 3, color: '#2a6a3c', light: '#e3f1e6' },
];
export const CATEGORIES = [
  { id: 'people', name: 'People', first: 7, later: 4 },
  { id: 'places', name: 'Places', first: 8, later: 4 },
  { id: 'events', name: 'Events', first: 5, later: 3 },
  { id: 'ideas', name: 'Ideas', first: 6, later: 3 },
];

const TEXT = {
  student: {
    people: [
      ['Hans Luther', 'Father', 'A copper miner who worked his way up to running smelters. He paid for Martin’s schooling and wanted him to become a lawyer.'],
      ['Margarethe Luther', 'Mother', 'Born Margarethe Lindemann, from a family in the Eisenach area. Luther remembered her as hard-working, prayerful and strict.'],
      ['Ursula Cotta', 'Eisenach, about 1498', 'Remembered as the kind woman who welcomed young Martin into her home while he was a schoolboy in Eisenach.'],
    ],
    places: [
      ['Eisleben', 'November 10, 1483', 'The Saxon mining town where Luther was born. By God’s providence, he would also die there, 62 years later.'],
      ['Mansfeld', 'From 1484', 'The family moved to this copper-mining town when Martin was a baby. Here he started school and learned his first Latin.'],
      ['Eisenach', '1498–1501', 'Luther finished school in this town, where his mother had relatives. He later called it his “beloved town.”'],
      ['University of Erfurt', 'From 1501', 'One of Germany’s leading universities. Luther studied the liberal arts here and then, as his father wished, began law.'],
    ],
    events: [
      ['Discovering a Bible', 'Erfurt, about 1503', 'In the university library Luther came across a complete Bible. He was amazed at how much more it held than the readings he had heard in church.'],
      ['Master of Arts', '1505', 'Luther earned his master’s degree, placing second of seventeen candidates. His proud father gave him a costly set of law books.'],
      ['The Thunderstorm', 'July 2, 1505', 'Caught in a storm near Stotternheim, Luther was terrified by a lightning bolt and cried out, “Help, Saint Anne! I will become a monk!”'],
    ],
    ideas: [
      ['Christ the Judge', 'Childhood', 'Young Luther pictured Christ mainly as a stern judge, seated on a rainbow, who had to be satisfied. The thought frightened him.'],
      ['Back to the Sources', 'Erfurt', 'The humanist scholars’ motto, ad fontes: read the ancient texts for yourself, in their original languages.'],
    ],
  },
  monk: {
    people: [
      ['Johann von Staupitz', 'Head of Luther’s order', 'Luther’s superior and confessor. He pointed the troubled monk to the wounds of Christ and pressed him to become a doctor of theology.'],
      ['Georg Spalatin', 'The Elector’s secretary', 'A chaplain and adviser to Frederick the Wise. Hundreds of Luther’s letters to him survive.'],
    ],
    places: [
      ['Erfurt Monastery', 'From July 1505', 'Two weeks after the thunderstorm, Luther entered the strict house of the Augustinian friars. His father was furious.'],
      ['Rome', '1510–1511', 'Sent on business for his order, Luther climbed the Holy Stairs on his knees. He was shocked by careless and worldly priests.'],
      ['University of Wittenberg', 'From 1508', 'A young university in a small town on the Elbe. Luther came to teach here, and it became the center of the Reformation.'],
    ],
    events: [
      ['First Mass', 'May 2, 1507', 'At the altar for the first time, Luther was so overcome at speaking to the holy God that he could hardly go on.'],
      ['Doctor of Theology', 'October 1512', 'Luther received his doctorate and swore to teach Scripture faithfully. He later appealed to this oath when he was told to be silent.'],
      ['Lectures on Psalms', '1513–1515', 'His first lectures as professor of Bible. He had Psalms printed with wide margins so students could write notes.'],
      ['Lectures on Romans', '1515–1516', 'Teaching Paul’s letter verse by verse deepened Luther’s understanding of sin, grace and faith.'],
    ],
    ideas: [
      ['Monastic Works', 'From 1505', 'Fasting, vigils and prayers without end. “If ever a monk got to heaven by his monkery,” Luther said, “it was I.”'],
      ['Confession and Penance', 'From 1505', 'Every sin had to be remembered and confessed. Luther could spend hours at it, and still fear he had missed one.'],
      ['Anfechtung', 'Spiritual struggle', 'Luther’s word for the assaults of doubt and dread that drove him to despair, and in the end to God’s promises.'],
      ['Righteousness of God', 'Romans 1:17', 'Luther came to see it as a gift received by faith, not a standard he had to reach. Historians debate just when this became clear to him.'],
    ],
  },
  challenger: {
    people: [
      ['Johann Tetzel', '1517', 'A Dominican friar and star preacher of indulgences. His sales near Wittenberg moved Luther to write the Ninety-Five Theses.'],
      ['Pope Leo X', 'Pope 1513–1521', 'A Medici who offered indulgences to help rebuild Saint Peter’s in Rome. He excommunicated Luther in January 1521.'],
      ['Johann Eck', 'Leipzig, 1519', 'A brilliant debater who pushed Luther to admit that popes and church councils could be wrong.'],
      ['Cardinal Cajetan', 'Augsburg, October 1518', 'The pope’s envoy, who ordered Luther to recant. Luther refused, and friends hurried him out of Augsburg by night.'],
      ['Frederick the Wise', 'Elector of Saxony', 'Luther’s prince. He insisted that Luther get a fair hearing in Germany, and kept him safe.'],
    ],
    places: [
      ['Castle Church', 'Wittenberg', 'Its door served as the university’s notice board. By tradition, Luther posted the Ninety-Five Theses here.'],
      ['Heidelberg', 'April 1518', 'Luther explained his theology to his fellow Augustinians. Martin Bucer, a future reformer, was won over in the audience.'],
      ['Worms', 'April 1521', 'Crowds filled the streets as Luther arrived to face Emperor Charles V. He had come under a promise of safe conduct.'],
    ],
    events: [
      ['Ninety-Five Theses', 'October 31, 1517', 'Luther’s points for debate about indulgences. Printers spread them across Germany within weeks.'],
      ['Leipzig Debate', 'Summer 1519', 'Luther and Eck argued over the authority of the pope. Luther said that some teachings of the condemned Jan Hus were Christian.'],
      ['Three Treatises', '1520', 'In a few months Luther wrote To the Christian Nobility, The Babylonian Captivity of the Church and The Freedom of a Christian.'],
      ['Burning the Papal Bull', 'December 10, 1520', 'Given sixty days to recant, Luther instead burned the pope’s decree, along with books of church law, outside Wittenberg.'],
      ['Here I Stand', 'April 18, 1521', '“My conscience is captive to the Word of God.” Luther refused to recant. The famous words “Here I stand” may have been added in print.'],
    ],
    ideas: [
      ['Indulgences', '1517', 'Certificates said to reduce the punishment due for sins. Luther argued that they gave people false security in place of repentance.'],
      ['Justification by Faith', 'Romans 3:28', 'God declares sinners righteous through faith in Christ, not because of their works. Luther later called this the “first and chief article.”'],
      ['Theology of the Cross', '1518', 'God is truly known in the weakness and suffering of Christ crucified, not by human wisdom and glory.'],
      ['Christian Freedom', '1520', 'Through faith a Christian is “lord of all, subject to none,” and through love a Christian is “servant of all, subject to all.”'],
      ['Scripture Alone', 'Sola Scriptura', 'Popes and councils can err. Scripture is the final authority by which every teaching must be judged.'],
      ['Priesthood of Believers', '1520', 'All baptized Christians share one spiritual standing before God. Pastors differ in their office, not in their rank.'],
    ],
  },
  reformer: {
    people: [
      ['Katharina von Bora', 'Luther’s wife', 'A nun who escaped her convent, by tradition in a wagon of herring barrels. She managed the Luthers’ busy household, farm and brewery.'],
      ['Philip Melanchthon', 'Colleague', 'A gifted scholar of Greek and Luther’s closest co-worker. He was the main author of the Augsburg Confession.'],
      ['Lucas Cranach', 'Painter', 'Wittenberg’s court painter and a close friend. His portraits and woodcuts made Luther’s face known across Europe.'],
      ['Erasmus of Rotterdam', 'Humanist scholar', 'His Greek New Testament was the basis for Luther’s translation. He wanted reform, but he and Luther clashed over free will.'],
      ['Ulrich Zwingli', 'Zurich', 'Leader of the Swiss Reformation. He and Luther agreed on much, but not on Christ’s presence in the Lord’s Supper.'],
    ],
    places: [
      ['Wartburg Castle', '1521–1522', 'After Worms, Frederick’s men staged a kidnapping and hid Luther here. He grew a beard and was known as “Knight George.”'],
      ['Luther House', 'Wittenberg', 'The former friary became home to Luther, Katharina, their children and many guests. His Table Talk was recorded here.'],
      ['Marburg Castle', 'October 1529', 'Luther and Zwingli met here to seek unity. They agreed on fourteen of fifteen articles, but parted over the Lord’s Supper.'],
    ],
    events: [
      ['German New Testament', 'September 1522', 'Translated from Greek in about eleven weeks at the Wartburg. The first printing sold out within months.'],
      ['Peasants’ War', '1524–1525', 'Peasants rose up, some quoting Luther. He first urged peace, then harshly called on the princes to crush the revolt.'],
      ['The Wedding', 'June 13, 1525', 'The former monk married a former nun, surprising even his friends. He said it would please his father and annoy the pope.'],
      ['Augsburg Confession', 'June 25, 1530', 'The evangelical princes and cities presented their statement of faith to Emperor Charles V.'],
      ['Complete German Bible', '1534', 'After twelve years of work with a team of scholars, the whole Bible was printed in German. It helped shape the language itself.'],
      ['Luther’s Death', 'February 18, 1546', 'He died in Eisleben, the town of his birth. The last note he wrote ended, “We are beggars. This is true.”'],
    ],
    ideas: [
      ['The Small Catechism', '1529', 'A simple guide for homes: the Ten Commandments, the Creed, the Lord’s Prayer and the sacraments, each asking, “What does this mean?”'],
      ['Hymns for the People', 'From 1524', 'Luther had whole congregations singing in their own language. The best known is “A Mighty Fortress Is Our God.”'],
      ['Bondage of the Will', '1525', 'Luther’s answer to Erasmus: sinners cannot turn to God by their own power. Salvation is God’s work from start to finish.'],
      ['Law and Gospel', 'Reading the Bible', 'The Law shows us our sin; the Gospel gives us Christ. Luther said that telling the two apart is the highest art in Christendom.'],
      ['The Lord’s Supper', '1520s', 'Luther rejected the sacrifice of the Mass, but held that Christ’s body and blood are truly present: “This is my body.”'],
      ['Vocation', 'Everyday calling', 'Parents, farmers and shoemakers serve God in their daily work as truly as any priest or monk.'],
    ],
  },
};

// Spaces are numbered 0-15, row by row: space = period * 4 + category. Cards are numbered in the order above.
export const CARDS = PERIODS.flatMap((p, r) => CATEGORIES.flatMap((c, col) => TEXT[p.id][c.id].map(([name, when, text]) => ({ name, when, text, period: r, cat: col, space: r * 4 + col }))));
export const SPACES = 16;
const BY_SPACE = Array.from({ length: SPACES }, (_, s) => CARDS.flatMap((c, id) => (c.space === s ? [id] : [])));
export const inSpace = (space) => BY_SPACE[space];
