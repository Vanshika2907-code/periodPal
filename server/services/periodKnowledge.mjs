// Curated, offline educational material for Ask Period Pal. Keep content and
// matching logic separate so topics and source links can be reviewed easily.
const who = { title: 'WHO: Menstrual health', url: 'https://www.who.int/news-room/fact-sheets/detail/menstrual-health' }
const nhsPeriods = { title: 'NHS: Periods', url: 'https://www.nhs.uk/conditions/periods/' }
const nhsPain = { title: 'NHS: Period pain', url: 'https://www.nhs.uk/symptoms/period-pain/' }
const nhsIrregular = { title: 'NHS: Irregular periods', url: 'https://www.nhs.uk/symptoms/irregular-periods/' }
const nhsPcos = { title: 'NHS: PCOS (PMOS)', url: 'https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/' }
const owhPcos = { title: 'Office on Women’s Health: PCOS', url: 'https://womenshealth.gov/a-z-topics/polycystic-ovary-syndrome' }
const nin = { title: 'ICMR–NIN: Dietary Guidelines for Indians', url: 'https://www.nin.res.in/dietaryguidelines/' }
const nhsDischarge = { title: 'NHS: Vaginal discharge', url: 'https://www.nhs.uk/conditions/vaginal-discharge/' }
const nhsHeavy = { title: 'NHS: Heavy periods', url: 'https://www.nhs.uk/conditions/heavy-periods/' }
const nhsPms = { title: 'NHS: PMS', url: 'https://www.nhs.uk/conditions/pre-menstrual-syndrome-pms/' }

export const periodKnowledge = [
  {
    id: 'cycle-basics', category: 'Menstrual health', title: 'How the menstrual cycle works',
    phrases: ['menstrual cycle', 'how does my cycle work', 'what is a period cycle', 'cycle explained', 'cycle length'],
    keywords: ['cycle', 'period', 'menstrual', 'uterus', 'ovary', 'ovulation', 'bleeding'],
    answer: {
      direct: 'The menstrual cycle is a repeating set of hormone-driven changes. A cycle is counted from the first day of one period to the first day of the next. Menstrual bleeding is when the uterus sheds its lining.',
      why: 'Hormones help the uterine lining grow and, in many cycles, an ovary releases an egg. If pregnancy does not occur, the lining is shed. The timing and symptoms differ between people and can vary over time.',
      typical: 'There is no single “perfect” cycle. Cycle timing can vary, especially in the first years after periods begin. A tracker records dates; it cannot tell what caused a change.',
      care: 'Record the first day of bleeding and any symptoms that matter to you. Bring those notes to an appointment if you have concerns.',
      seek: 'Consider speaking with a healthcare professional about a major or repeated change, or symptoms that disrupt school, work, sleep, or everyday life.',
    }, related: ['cycle-phases', 'irregular-periods', 'period-symptoms'], sources: [who, nhsPeriods],
  },
  {
    id: 'cycle-phases', category: 'Menstrual health', title: 'The four commonly described cycle phases',
    phrases: ['four phases', 'cycle phases', 'follicular phase', 'luteal phase', 'ovulation phase'],
    keywords: ['phase', 'menstruation', 'follicular', 'ovulation', 'luteal', 'hormones', 'cycle'],
    answer: {
      direct: 'Health education often describes menstruation, the follicular phase, ovulation, and the luteal phase. These are useful labels for changing hormone and uterine activity, but they are not four equal calendar blocks.',
      why: 'During menstruation the uterine lining sheds. In the follicular phase an egg develops while the lining starts to build. Ovulation is egg release. In the luteal phase the body prepares for a possible pregnancy; without pregnancy, hormone levels fall and another period begins.',
      typical: 'Ovulation timing varies, and not everyone ovulates on the same cycle day. Calendar predictions are estimates, not confirmation that ovulation happened.',
      care: 'If you track phases, pair estimates with your actual bleeding dates and how you feel. You do not need to follow a phase-based diet or exercise plan.',
      seek: 'Ask a healthcare professional if periods are repeatedly absent or highly unpredictable, or if symptoms are affecting daily life.',
    }, related: ['cycle-basics', 'irregular-periods', 'cycle-nutrition'], sources: [who, nhsPeriods],
  },
  {
    id: 'irregular-periods', category: 'Menstrual health', title: 'Late, missed, or irregular periods',
    phrases: ['period late', 'period delayed', 'missed period', 'why are my periods irregular', 'late periods', 'period not coming', 'skipped period'],
    keywords: ['late', 'delayed', 'missed', 'irregular', 'skip', 'skipped', 'absent', 'timing', 'cycle', 'period'],
    answer: {
      direct: 'A period that arrives later than expected can happen for many reasons. One late or missed period by itself does not identify the cause.',
      why: 'Cycle timing can be affected by normal variation and many health or life factors, including stress, illness, changes in routine, some medicines, pregnancy, or conditions that affect hormones. A chat cannot distinguish among these.',
      typical: 'Periods may be irregular during the first years after they begin. Your own pattern and any major change matter more than a prediction from an app.',
      care: 'Note your actual dates and any symptoms. If pregnancy is possible, a test and private guidance from a qualified healthcare professional can help. Avoid trying to “force” a period with supplements or remedies.',
      seek: 'Contact a healthcare professional if you repeatedly miss periods, your pattern changes significantly, bleeding occurs between periods, or you are worried. Seek prompt help for severe pain, fainting, or very heavy bleeding.',
    }, related: ['cycle-basics', 'pcos-awareness', 'when-to-seek-care'], sources: [nhsIrregular, who, nhsPcos],
  },
  {
    id: 'period-symptoms', category: 'Menstrual health', title: 'Common period symptoms',
    phrases: ['common period symptoms', 'symptoms during periods', 'what happens on your period', 'period symptoms normal'],
    keywords: ['symptoms', 'period', 'cramp', 'bloat', 'headache', 'tender', 'fatigue', 'mood'],
    answer: {
      direct: 'Some people notice cramps, bloating, headache, tiredness, breast tenderness, or mood changes before or during bleeding. Others have few symptoms.',
      why: 'Hormone changes and the process of shedding the uterine lining can affect the body in different ways. Symptoms can also have causes unrelated to the menstrual cycle.',
      typical: 'Mild, short-lived symptoms can be common, but pain or bleeding that prevents normal activities deserves attention. “Common” does not mean you have to put up with distressing symptoms.',
      care: 'Track what you notice and when. Rest, warmth, regular meals, fluids, and comfortable movement may support general wellbeing.',
      seek: 'Speak with a clinician if symptoms are severe, worsening, new, or repeatedly disrupting daily life.',
    }, related: ['cramps', 'pms', 'when-to-seek-care'], sources: [who, nhsPeriods, nhsPain],
  },
  {
    id: 'cramps', category: 'Menstrual health', title: 'Period cramps and pain',
    phrases: ['period cramps', 'stomach hurts during period', 'belly pain on period', 'period pain', 'what helps cramps', 'painful periods'],
    keywords: ['cramp', 'cramps', 'pain', 'hurt', 'ache', 'stomach', 'belly', 'abdomen', 'pelvic', 'period'],
    answer: {
      direct: 'Period cramps are aches or tightening in the lower abdomen around the time of bleeding. Mild cramps are common, but intense or worsening pain should not be dismissed.',
      why: 'The uterus contracts as it sheds its lining. Pain can also have other causes, which a clinician can assess if it is severe or persistent.',
      typical: 'People experience pain differently. Severe pain, pain outside bleeding days, or pain that interferes with normal activities is a reason to ask for medical advice.',
      care: 'A warm pack, rest, fluids, and gentle movement if comfortable may help some people. If considering medicine, ask a trusted adult, pharmacist, or clinician what is suitable for your age and health.',
      seek: 'Get medical advice for severe, new, worsening, or activity-limiting pain. Seek urgent help if severe pain comes with fainting, trouble breathing, or feeling very unwell.',
    }, related: ['cramps-worse', 'cramp-care', 'when-to-seek-care'], sources: [nhsPain, who],
  },
  {
    id: 'cramps-worse', category: 'Menstrual health', title: 'Why cramps can feel worse sometimes',
    phrases: ['why are cramps worse', 'cramps getting worse', 'worse period pain'],
    keywords: ['cramps', 'worse', 'severe', 'pain', 'change', 'cause'],
    answer: {
      direct: 'Cramp intensity can change from one period to another. A change alone does not reveal the cause.',
      why: 'Pain can be influenced by uterine contractions and by health conditions that need an assessment. A clinician can help explore repeated or significant changes.',
      typical: 'Pain that is newly severe, progressively worse, happens outside periods, or limits your usual activities is worth discussing.',
      care: 'Write down when pain starts, how long it lasts, and how it affects you. Use gentle comfort measures that feel safe for you.',
      seek: 'Talk to a healthcare professional about worsening or disruptive pain; seek urgent help if pain is severe and you feel faint or very unwell.',
    }, related: ['cramps', 'cramp-care', 'when-to-seek-care'], sources: [nhsPain, who],
  },
  {
    id: 'cramp-care', category: 'Fitness & wellness', title: 'Comfort measures for period discomfort',
    phrases: ['what helps period cramps', 'period discomfort relief', 'how to feel better on period'],
    keywords: ['help', 'relief', 'comfort', 'heat', 'warm', 'movement', 'rest', 'cramp', 'pain'],
    answer: {
      direct: 'There is no one comfort plan that works for everyone. Gentle warmth, rest, fluids, and easy movement if it feels comfortable are options some people find soothing.',
      why: 'Comfort strategies can make a difficult day easier, but they do not explain or treat every possible cause of pain.',
      typical: 'You can change your activity based on how you feel. You do not need to exercise through pain or follow a rigid “cycle syncing” routine.',
      care: 'Try one low-risk comfort option at a time and notice what feels helpful. Ask an adult or clinician before taking medicines, especially if you have health conditions or allergies.',
      seek: 'Ask for medical advice when pain is severe, getting worse, or affecting school, sleep, or everyday activities.',
    }, related: ['cramps', 'movement-periods', 'sleep-recovery'], sources: [nhsPain, who],
  },
  {
    id: 'spotting', category: 'Menstrual health', title: 'Spotting between periods',
    phrases: ['spotting between periods', 'light bleeding between periods', 'bleeding between periods'],
    keywords: ['spotting', 'spot', 'bleeding', 'between', 'periods', 'unexpected'],
    answer: {
      direct: 'Spotting means a small amount of bleeding outside your usual period. It can happen for different reasons, and appearance alone cannot show why.',
      why: 'Possible explanations include hormone changes, contraception, pregnancy, infection, or other health factors. A clinician can ask about timing and symptoms and decide whether evaluation is needed.',
      typical: 'A one-off small spot may not be an emergency, but repeated or unexplained bleeding should be discussed with a healthcare professional.',
      care: 'Record the date, amount, and any pain or other symptoms. If pregnancy is possible, seek timely confidential medical guidance.',
      seek: 'Seek medical advice for bleeding between periods, especially if it repeats, follows sex, is accompanied by pain, or you feel unwell. Heavy bleeding with faintness needs urgent help.',
    }, related: ['irregular-periods', 'when-to-seek-care', 'discharge'], sources: [nhsIrregular, { title: 'NHS: Bleeding between periods', url: 'https://www.nhs.uk/symptoms/vaginal-bleeding-between-periods-or-after-sex/' }],
  },
  {
    id: 'discharge', category: 'Menstrual health', title: 'Vaginal discharge and changes',
    phrases: ['vaginal discharge', 'normal discharge', 'discharge changes', 'vaginal fluid'],
    keywords: ['discharge', 'fluid', 'vaginal', 'smell', 'itch', 'itching', 'colour', 'color'],
    answer: {
      direct: 'Vaginal discharge is fluid that helps keep the vagina clean and moist. Its amount and texture can vary across the cycle.',
      why: 'Hormone changes can affect discharge. A strong or unusual smell, change in colour, itching, soreness, or pain when urinating can signal a need for assessment.',
      typical: 'There is natural variation; a brief description online cannot determine whether a change is normal for you.',
      care: 'Wash the outside gently with water and avoid scented products inside the vagina. Note changes and symptoms for a clinician.',
      seek: 'Ask a healthcare professional about a new or persistent change, especially with itching, soreness, unusual smell, or pelvic pain.',
    }, related: ['spotting', 'hygiene', 'when-to-seek-care'], sources: [nhsDischarge],
  },
  {
    id: 'pms', category: 'Emotional wellness', title: 'PMS and pre-period changes',
    phrases: ['what is pms', 'premenstrual syndrome', 'mood before period', 'symptoms before period'],
    keywords: ['pms', 'premenstrual', 'before', 'period', 'mood', 'irritable', 'tender', 'bloat'],
    answer: {
      direct: 'PMS is a name for physical or emotional symptoms that some people notice in the days or weeks before a period. Symptoms and their timing differ.',
      why: 'The exact reasons are not fully understood; sensitivity to normal hormone changes may play a part. Other health or life factors can also affect mood and energy.',
      typical: 'Mild symptoms can happen, but severe mood changes or symptoms that disrupt everyday life deserve support.',
      care: 'A simple symptom diary over a few cycles can help you and a clinician see timing. Keep usual routines flexible and make room for rest and support.',
      seek: 'Talk with a healthcare professional if symptoms are severe or interfering with daily life. If you feel unsafe or at risk of harming yourself, tell a trusted adult and seek urgent local support now.',
    }, related: ['mood-changes', 'stress-support', 'when-to-seek-care'], sources: [nhsPms, who],
  },
  {
    id: 'pcos-awareness', category: 'PCOS & hormones', title: 'PCOS / PMOS awareness',
    phrases: ['what is pcos', 'what does pcos mean', 'polycystic ovary syndrome', 'pcod meaning', 'pcos explained'],
    keywords: ['pcos', 'pcod', 'p.m.o.s', 'polycystic', 'ovary', 'syndrome', 'hormone', 'metabolic'],
    answer: {
      direct: 'PCOS is a hormone-related and metabolic health condition; some health systems now use the name polyendocrine metabolic ovarian syndrome (PMOS). The name does not mean that a person has ovarian cysts in every case.',
      why: 'It can affect menstrual patterns, skin, hair growth, and metabolism. Similar symptoms can have other causes, so a symptom list or app cannot diagnose it.',
      typical: 'PCOS experiences vary widely. One symptom, such as acne or an irregular period, does not prove that someone has PCOS.',
      care: 'A qualified clinician can review history and decide whether an evaluation is appropriate. General habits such as regular nourishing meals, movement, and sleep can support wellbeing but are not a guaranteed treatment or cure.',
      seek: 'Consider an appointment for repeated missed or irregular periods, persistent acne or hair changes, or other ongoing concerns. Do not start supplements or restrictive diets based on online claims.',
    }, related: ['pcos-signs', 'insulin-resistance', 'pcos-myths'], sources: [nhsPcos, owhPcos],
  },
  {
    id: 'pcos-signs', category: 'PCOS & hormones', title: 'PCOS symptoms and evaluation',
    phrases: ['symptoms of pcos', 'signs of pcos', 'how is pcos checked', 'pcos diagnosis'],
    keywords: ['pcos', 'signs', 'symptoms', 'irregular', 'period', 'acne', 'hair', 'diagnosis', 'test'],
    answer: {
      direct: 'PCOS may be associated with irregular or absent periods, acne, or increased facial/body hair, among other features. Not everyone has the same symptoms.',
      why: 'Several conditions can cause similar changes. Diagnosis requires a healthcare professional to consider the full history and appropriate evaluation; a single symptom or scan is not enough for this chat to decide.',
      typical: 'Symptoms can vary and change over time. They do not reflect a person’s effort, worth, or character.',
      care: 'If you are concerned, jot down period dates and changes you have noticed, then discuss them with a clinician. Ask what any suggested test is for.',
      seek: 'Seek an appointment for persistent changes or repeated missed periods. Period Pal cannot diagnose PCOS or interpret your test results.',
    }, related: ['pcos-awareness', 'irregular-periods', 'insulin-resistance'], sources: [nhsPcos, owhPcos],
  },
  {
    id: 'insulin-resistance', category: 'PCOS & hormones', title: 'Insulin resistance in plain language',
    phrases: ['what is insulin resistance', 'insulin resistance and pcos', 'insulin explained'],
    keywords: ['insulin', 'resistance', 'pcos', 'glucose', 'blood', 'sugar', 'metabolic'],
    answer: {
      direct: 'Insulin is a hormone that helps move glucose from the blood into cells for energy. Insulin resistance means cells respond less effectively, so the body may need to make more insulin.',
      why: 'Insulin resistance can be one feature associated with PCOS, but it is not present or experienced the same way by everyone with PCOS.',
      typical: 'A general explanation cannot tell whether you personally have insulin resistance. That requires clinical assessment and, when appropriate, tests interpreted by a professional.',
      care: 'Regular meals with a mix of foods, enjoyable movement, and enough rest support general health. No single food or strict diet cures insulin resistance.',
      seek: 'Ask a clinician to explain any test results or symptoms. Avoid self-diagnosing from online quizzes.',
    }, related: ['pcos-awareness', 'balanced-meals', 'nutrition-myths'], sources: [nhsPcos, owhPcos, nin],
  },
  {
    id: 'pcos-myths', category: 'PCOS & hormones', title: 'PCOS myths and respectful language',
    phrases: ['pcos myths', 'pcos misconceptions', 'is pcos my fault', 'pcos can be cured'],
    keywords: ['pcos', 'myth', 'misconception', 'fault', 'cure', 'cyst', 'infertility'],
    answer: {
      direct: 'PCOS is not a personal failure, and it is not diagnosed from one symptom. The word “polycystic” can be confusing: the condition does not mean everyone has ovarian cysts.',
      why: 'PCOS is a complex health condition with different features for different people. Care focuses on a person’s concerns and health needs.',
      typical: 'Many myths online overpromise a cure, blame a person, or claim every person with PCOS will have the same future. Those claims are not reliable.',
      care: 'Look for qualified health sources and ask a clinician what applies to you. Avoid products that promise a quick cure or tell you to stop prescribed care.',
      seek: 'If PCOS worries you, a healthcare professional can discuss evaluation and support without judgment.',
    }, related: ['pcos-awareness', 'pcos-signs', 'nutrition-myths'], sources: [nhsPcos, owhPcos],
  },
  {
    id: 'balanced-meals', category: 'Nutrition & food', title: 'Balanced meals and Indian food options',
    phrases: ['what should i eat', 'balanced indian meal', 'healthy food for periods', 'nutrition during cycle'],
    keywords: ['food', 'eat', 'nutrition', 'meal', 'diet', 'indian', 'rice', 'roti', 'dal', 'vegetable'],
    answer: {
      direct: 'There is no required “period diet.” A varied pattern of familiar foods can include grains such as rice or roti, dal/beans or another protein, vegetables or fruit, and fats you enjoy.',
      why: 'Different foods provide different nutrients and energy. Needs and access differ; one menu cannot fit every body, culture, budget, allergy, or medical need.',
      typical: 'You do not need to avoid ordinary foods because you are on your period, and no food can reliably “balance” hormones by itself.',
      care: 'Choose regular meals and snacks that feel satisfying and accessible. Options may include dal, chana, rajma, eggs, tofu, paneer, curd, vegetables, fruit, nuts, or seeds when suitable.',
      seek: 'Ask a clinician or registered dietitian for advice if food or symptoms are affecting your health, or if you are considering a restrictive diet or supplements.',
    }, related: ['iron-foods', 'protein-fibre', 'hydration'], sources: [nin],
  },
  {
    id: 'iron-foods', category: 'Nutrition & food', title: 'Iron and food',
    phrases: ['iron rich foods', 'foods with iron', 'iron during periods', 'period blood iron'],
    keywords: ['iron', 'food', 'foods', 'bleeding', 'anaemia', 'anemia', 'dal', 'beans', 'spinach'],
    answer: {
      direct: 'Iron is a nutrient used to make healthy red blood cells. Foods containing iron include beans, lentils, chickpeas, tofu, some seeds and greens, and animal foods such as meat where those fit your diet.',
      why: 'People with heavy bleeding may be at risk of iron deficiency, but tiredness alone cannot confirm low iron. A clinician can assess symptoms and decide whether a blood test is needed.',
      typical: 'Food choices and absorption vary. Do not assume that a particular symptom means anaemia or start high-dose iron on your own.',
      care: 'Include iron-containing foods as part of varied meals. Vitamin C-containing foods eaten alongside plant sources can support iron absorption.',
      seek: 'Ask a healthcare professional about ongoing fatigue, breathlessness, heavy bleeding, or whether testing or a supplement is right for you.',
    }, related: ['heavy-periods', 'balanced-meals', 'when-to-seek-care'], sources: [nin, nhsHeavy, who],
  },
  {
    id: 'protein-fibre', category: 'Nutrition & food', title: 'Protein and fibre in everyday meals',
    phrases: ['protein and fibre', 'protein foods', 'fibre foods', 'fiber foods'],
    keywords: ['protein', 'fibre', 'fiber', 'food', 'beans', 'dal', 'egg', 'tofu', 'wholegrain'],
    answer: {
      direct: 'Protein and fibre come from many foods. Dal, beans, peas, chickpeas, tofu, eggs, dairy, nuts, seeds, vegetables, fruit, and whole grains can contribute, depending on what you eat.',
      why: 'These nutrients have roles in everyday body function and can make meals satisfying. They are not a special treatment for menstrual symptoms or PCOS.',
      typical: 'There is no one required portion plan for everyone. Needs depend on age, health, activity, culture, and food access.',
      care: 'Add foods gradually in a way that suits your appetite and digestion. Drink fluids regularly.',
      seek: 'Ask a clinician or dietitian for individualized advice if you have allergies, digestive symptoms, or a health condition affecting food needs.',
    }, related: ['balanced-meals', 'hydration', 'nutrition-myths'], sources: [nin],
  },
  {
    id: 'hydration', category: 'Nutrition & food', title: 'Hydration and periods',
    phrases: ['how much water', 'hydration during period', 'water on my period', 'does water help cramps'],
    keywords: ['water', 'hydration', 'fluids', 'drink', 'period', 'bloating', 'cramp'],
    answer: {
      direct: 'Drinking fluids regularly supports normal body functions. Water is a useful option, but your needs vary with weather, activity, health, and other factors.',
      why: 'Staying hydrated may help you feel generally well, but it is not a guaranteed way to stop cramps, bloating, or bleeding.',
      typical: 'There is not one exact amount that fits everyone. Thirst, routine, and clinician advice can guide you.',
      care: 'Keep a drink nearby and include soups or other fluids if you like. You do not need “detox” drinks or special teas.',
      seek: 'Ask a healthcare professional for advice if you have a condition affecting fluid intake or signs of dehydration.',
    }, related: ['balanced-meals', 'cramp-care', 'nutrition-myths'], sources: [nin],
  },
  {
    id: 'nutrition-myths', category: 'Nutrition & food', title: 'Food and hormone myths',
    phrases: ['foods to avoid on period', 'foods that balance hormones', 'period food myths', 'pcos diet cure'],
    keywords: ['food', 'foods', 'avoid', 'myth', 'hormone', 'balance', 'cure', 'detox', 'diet'],
    answer: {
      direct: 'No single food, tea, or restrictive diet is proven to “reset” a menstrual cycle or cure PCOS. Nutrition advice should be practical, varied, and appropriate for the person.',
      why: 'Menstrual patterns can be influenced by many factors that food alone cannot explain. Online claims often oversimplify this.',
      typical: 'You can eat foods you enjoy during your period unless you have an allergy or personal medical advice to avoid something.',
      care: 'Choose a balanced pattern that respects your culture, budget, appetite, and health. Be cautious of detoxes, miracle supplements, and strict elimination plans.',
      seek: 'Check with a qualified clinician or dietitian before supplements or major diet changes, especially if you are still growing.',
    }, related: ['balanced-meals', 'pcos-myths', 'iron-foods'], sources: [nin, owhPcos],
  },
  {
    id: 'movement-periods', category: 'Fitness & wellness', title: 'Movement during your period',
    phrases: ['exercise on period', 'workout during period', 'movement during menstruation', 'can i exercise with cramps'],
    keywords: ['exercise', 'workout', 'movement', 'walk', 'yoga', 'period', 'cramps', 'activity'],
    answer: {
      direct: 'Movement during a period is a personal choice. A walk, stretch, sport, or rest day can all be reasonable depending on how you feel.',
      why: 'Activity preferences and symptoms vary. Gentle movement feels soothing for some people, while others need rest.',
      typical: 'You do not need to exercise to “fix” your cycle or push through pain. There is no single cycle-based training schedule that everyone must follow.',
      care: 'Choose accessible, comfortable movement and adjust intensity. Drink fluids and stop if you feel dizzy, unwell, or have worsening pain.',
      seek: 'Discuss repeated pain, faintness, or symptoms that stop you from usual activities with a healthcare professional.',
    }, related: ['cramp-care', 'strength-training', 'sleep-recovery'], sources: [who, nin],
  },
  {
    id: 'strength-training', category: 'Fitness & wellness', title: 'Strength training and menstrual health',
    phrases: ['strength training and periods', 'lifting weights on period', 'exercise and cycle health'],
    keywords: ['strength', 'training', 'weights', 'exercise', 'fitness', 'cycle', 'period'],
    answer: {
      direct: 'Strength training can be part of general physical activity if it is appropriate and enjoyable for you. Period timing alone does not mean you must train or stop training.',
      why: 'Energy, symptoms, experience, and access vary. Research does not support one required workout plan for every phase and person.',
      typical: 'It is fine to adjust or rest when you feel unwell. If you are new to training, start gently and learn safe technique.',
      care: 'Focus on comfort, gradual progression, rest, and enough food and fluids. Ask a trusted adult or qualified coach for age-appropriate support.',
      seek: 'Get medical advice for pain, faintness, unusual breathlessness, or bleeding that affects activity.',
    }, related: ['movement-periods', 'sleep-recovery', 'balanced-meals'], sources: [who, nin],
  },
  {
    id: 'sleep-recovery', category: 'Fitness & wellness', title: 'Sleep and recovery',
    phrases: ['sleep during period', 'tired on period', 'sleep and cycle', 'period fatigue'],
    keywords: ['sleep', 'tired', 'fatigue', 'energy', 'recovery', 'rest', 'period'],
    answer: {
      direct: 'Sleep needs and energy can vary. A steady, calming bedtime routine and room for rest may support general wellbeing.',
      why: 'Mood, pain, stress, schedules, and many health factors can affect sleep and tiredness; a period is only one possible part of the picture.',
      typical: 'Feeling tired sometimes can happen, but ongoing or severe fatigue deserves attention rather than being automatically blamed on hormones.',
      care: 'Try a regular sleep schedule where possible, reduce late screen use if that helps, and keep meals and hydration steady.',
      seek: 'Talk with a healthcare professional if tiredness persists, disrupts daily life, or comes with heavy bleeding or breathlessness.',
    }, related: ['stress-support', 'balanced-meals', 'heavy-periods'], sources: [who, nin],
  },
  {
    id: 'stress-support', category: 'Emotional wellness', title: 'Stress and cycle wellbeing',
    phrases: ['stress and periods', 'stress affects cycle', 'stress support', 'period stress'],
    keywords: ['stress', 'anxiety', 'worry', 'cycle', 'period', 'mood', 'support'],
    answer: {
      direct: 'Stress can affect how you feel and may be one of several factors related to cycle changes. It cannot explain every late or irregular period by itself.',
      why: 'The body responds to many physical and emotional factors, and cycle changes have multiple possible causes.',
      typical: 'Feeling stressed or having mood changes does not mean you caused a health problem.',
      care: 'Small supports may include talking with someone you trust, taking breaks, gentle movement, sleep, or a calming activity. Choose what feels safe and realistic.',
      seek: 'Reach out to a trusted adult or health professional if stress feels overwhelming, affects daily life, or you feel unsafe.',
    }, related: ['mood-changes', 'pms', 'sleep-recovery'], sources: [who, nhsPms],
  },
  {
    id: 'mood-changes', category: 'Emotional wellness', title: 'Mood changes around a period',
    phrases: ['mood swings before period', 'emotional before period', 'sad before period', 'irritable on period'],
    keywords: ['mood', 'emotional', 'sad', 'irritable', 'anxious', 'period', 'cycle'],
    answer: {
      direct: 'Some people notice mood changes before or during a period; others do not. Mood changes can have many influences and are not always caused by hormones.',
      why: 'Cycle-related hormone changes may be one influence, alongside sleep, stress, relationships, school, and health.',
      typical: 'Strong or persistent distress is not something you need to manage alone or simply accept as “just hormones.”',
      care: 'If useful, note timing and what support helps. Talk to someone safe and make space for rest and activities that steady you.',
      seek: 'Talk with a trusted adult or clinician if mood symptoms disrupt daily life. If you feel at risk of harming yourself, seek urgent help now and tell a trusted adult.',
    }, related: ['pms', 'stress-support', 'sleep-recovery'], sources: [who, nhsPms],
  },
  {
    id: 'hygiene', category: 'Menstrual hygiene', title: 'Menstrual product hygiene',
    phrases: ['period hygiene', 'how to stay clean on period', 'menstrual hygiene', 'change pad', 'pad hygiene'],
    keywords: ['hygiene', 'pad', 'pads', 'tampon', 'cup', 'product', 'change', 'clean', 'wash'],
    answer: {
      direct: 'Pads, tampons, cups, period underwear, and clean reusable cloths are options. The right product is one that is safe, comfortable, accessible, and used according to its instructions.',
      why: 'Changing, washing, drying, or disposing of products safely helps support comfort and hygiene. Access to clean water and private facilities matters too.',
      typical: 'Flow and product needs vary. There is no shame in needing to change more often or choosing a different product.',
      care: 'Wash hands before and after changing products. Follow the product’s instructions for wear time, cleaning, and storage; do not leave a tampon in longer than its package says.',
      seek: 'Ask a healthcare professional if a product causes pain, irritation, unusual discharge, fever, or if you feel suddenly very unwell.',
    }, related: ['pads-tampons-cups', 'discharge', 'when-to-seek-care'], sources: [who],
  },
  {
    id: 'pads-tampons-cups', category: 'Menstrual hygiene', title: 'Choosing pads, tampons, or cups',
    phrases: ['tampon vs pad', 'menstrual cup', 'how to use a tampon', 'period product choices'],
    keywords: ['tampon', 'pad', 'cup', 'product', 'choose', 'insert', 'reusable'],
    answer: {
      direct: 'Pads sit in underwear; tampons and cups collect flow inside the vagina; period underwear absorbs flow. A product choice is personal and can change over time.',
      why: 'Comfort, access, flow, activity, and preference all matter. No product is required to be a “real” period product.',
      typical: 'It is okay to choose an external product if inserting something is uncomfortable or not preferred. Follow the product’s exact safety and cleaning instructions.',
      care: 'Wash hands before and after handling products. Change or empty them at the intervals on the package, and clean reusable products as directed.',
      seek: 'Stop using a product and ask a health professional if it causes pain, irritation, or you cannot remove it. Seek urgent help for sudden fever, rash, vomiting, dizziness, or feeling seriously unwell while using an internal product.',
    }, related: ['hygiene', 'discharge', 'when-to-seek-care'], sources: [who],
  },
  {
    id: 'heavy-periods', category: 'Medical awareness', title: 'Heavy periods and when to get help',
    phrases: ['heavy period', 'very heavy bleeding', 'bleeding through pad', 'period too heavy'],
    keywords: ['heavy', 'bleeding', 'flow', 'soak', 'pad', 'tampon', 'clot', 'tired', 'period'],
    answer: {
      direct: 'A period may be considered heavy when bleeding is difficult to manage or affects daily life. A tracker cannot measure blood loss reliably or identify the cause.',
      why: 'Heavy bleeding can have different causes and may contribute to iron deficiency. A healthcare professional can assess your symptoms and options.',
      typical: 'People use different products and have different flows. What matters is how much it affects you and whether it is a change for you.',
      care: 'Note how often you need to change products, how long bleeding lasts, and whether you feel weak or dizzy. This can help at an appointment.',
      seek: 'Arrange medical advice for repeated heavy bleeding or bleeding that disrupts life. Seek urgent help if you are soaking through products rapidly and feel faint, weak, short of breath, or very unwell.',
    }, related: ['iron-foods', 'irregular-periods', 'when-to-seek-care'], sources: [nhsHeavy, who],
  },
  {
    id: 'when-to-seek-care', category: 'Medical awareness', title: 'When to ask a healthcare professional',
    phrases: ['when to see a doctor', 'when should i see a gynecologist', 'when to seek medical help', 'period warning signs'],
    keywords: ['doctor', 'gynecologist', 'clinician', 'medical', 'help', 'warning', 'urgent', 'severe', 'period'],
    answer: {
      direct: 'You can ask for medical advice whenever a period or symptom worries you. Severe pain, repeated missed periods, bleeding that disrupts life, or ongoing changes deserve to be taken seriously.',
      why: 'A clinician can ask about your history, examine you if appropriate, and explain whether any tests are useful. Period Pal cannot assess urgency or diagnose a cause.',
      typical: 'You do not have to wait until symptoms are extreme to ask for help. Tracking dates and symptoms can make the conversation easier.',
      care: 'If you are young, you can ask a trusted adult to help arrange care, or ask a clinic what confidential support is available where you live.',
      seek: 'Get urgent local help for severe pain with fainting, trouble breathing, sudden confusion, or very heavy bleeding with weakness or faintness. If you feel in immediate danger, contact local emergency services.',
    }, related: ['heavy-periods', 'cramps', 'irregular-periods'], sources: [who, nhsPain, nhsHeavy],
  },
  {
    id: 'tests-terms', category: 'Medical awareness', title: 'Common menstrual health tests and terms',
    phrases: ['period blood tests explained', 'hormone tests', 'ultrasound for pcos', 'medical terms period'],
    keywords: ['test', 'tests', 'blood', 'hormone', 'ultrasound', 'scan', 'diagnosis', 'medical', 'term'],
    answer: {
      direct: 'A clinician may ask about your cycle and symptoms and, depending on your situation, discuss blood tests or imaging. Which tests are useful is individual.',
      why: 'Tests help answer specific clinical questions; there is no single test package that applies to every late period, cramp, or PCOS concern.',
      typical: 'A test result needs context. Online explanations cannot interpret your result or confirm a diagnosis.',
      care: 'It is okay to ask: What is this test checking? What might happen next? Are there alternatives? Can you explain my result in plain language?',
      seek: 'Discuss results with the healthcare professional who ordered them. Do not start, stop, or change treatment based only on a chatbot answer.',
    }, related: ['pcos-signs', 'when-to-seek-care', 'irregular-periods'], sources: [nhsPcos, owhPcos, nhsIrregular],
  },
]

export const knowledgeById = new Map(periodKnowledge.map((entry) => [entry.id, entry]))
export const topicCategories = [...new Set(periodKnowledge.map((entry) => entry.category))]
