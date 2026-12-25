/**
 * Short home-style recipes for the cook, in Hindi and English.
 * Kept simple on purpose: 3–5 steps, light oil, everyday masalas.
 * Amounts of the main ingredients come from the day's menu, not from here.
 * Dishes that are served as they are (fruit, curd, nuts…) have no recipe.
 */
export interface Recipe {
  hi: string[]
  en: string[]
}

export const RECIPES: Record<string, Recipe> = {
  rice: {
    hi: ['चावल को 2–3 बार धोकर 20 मिनट भिगो दें।', 'एक कप चावल में दो कप पानी डालें।', 'कुकर में 2 सीटी लगाएँ, फिर भाप अपने आप निकलने दें।'],
    en: ['Wash the rice 2–3 times and soak for 20 minutes.', 'Use two cups of water for every cup of rice.', 'Pressure cook for 2 whistles, then let the steam go down on its own.'],
  },
  chapati: {
    hi: ['आटे में थोड़ा-थोड़ा पानी डालकर नरम आटा गूँथें, 15 मिनट ढककर रखें।', 'बराबर लोइयाँ बनाकर पतली रोटी बेलें।', 'गरम तवे पर दोनों तरफ़ सेकें, फिर आँच पर फुलाएँ।', 'घी न लगाएँ, जब तक न कहा जाए।'],
    en: ['Knead a soft dough with water, cover and rest for 15 minutes.', 'Make equal balls and roll thin rotis.', 'Cook both sides on a hot tawa, then puff on the flame.', 'No ghee unless asked.'],
  },
  'moong-dal': {
    hi: ['दाल धोकर कुकर में हल्दी, नमक और तीन गुना पानी के साथ डालें।', '3 सीटी लगाएँ।', 'एक चम्मच तेल में जीरा, हींग, प्याज़ और टमाटर भूनें।', 'तड़का दाल में मिलाएँ, 2 मिनट उबालें।'],
    en: ['Wash the dal; add turmeric, salt and three times the water in the cooker.', 'Cook for 3 whistles.', 'In one spoon of oil, fry cumin, hing, onion and tomato.', 'Add this tadka to the dal and boil for 2 minutes.'],
  },
  'chana-dal': {
    hi: ['दाल धोकर 1 घंटा भिगोएँ।', 'हल्दी, नमक और पानी के साथ 4 सीटी लगाएँ।', 'एक चम्मच तेल में जीरा, प्याज़, टमाटर, अदरक भूनें।', 'तड़का मिलाएँ, ऊपर से धनिया डालें।'],
    en: ['Wash the dal and soak for 1 hour.', 'Pressure cook with turmeric, salt and water for 4 whistles.', 'In one spoon of oil, fry cumin, onion, tomato and ginger.', 'Mix in the tadka and top with coriander.'],
  },
  dal: {
    hi: ['अरहर दाल धोकर हल्दी, नमक और पानी के साथ कुकर में डालें।', '3–4 सीटी लगाएँ।', 'एक चम्मच तेल में जीरा, हींग, प्याज़, टमाटर भूनें।', 'तड़का मिलाएँ, 2 मिनट उबालें, धनिया डालें।'],
    en: ['Wash the toor dal; cook with turmeric, salt and water.', 'Pressure cook for 3–4 whistles.', 'In one spoon of oil, fry cumin, hing, onion and tomato.', 'Mix in the tadka, boil for 2 minutes, add coriander.'],
  },
  rajma: {
    hi: ['राजमा रात भर भिगोएँ।', 'नमक के साथ कुकर में 6–7 सीटी लगाएँ, नरम होने तक।', 'एक चम्मच तेल में प्याज़, अदरक-लहसुन, टमाटर और राजमा मसाला भूनें।', 'राजमा पानी सहित डालें, 10 मिनट धीमी आँच पर पकाएँ।'],
    en: ['Soak the rajma overnight.', 'Pressure cook with salt for 6–7 whistles, until soft.', 'In one spoon of oil, fry onion, ginger-garlic, tomato and rajma masala.', 'Add the rajma with its water and simmer for 10 minutes.'],
  },
  chhole: {
    hi: ['छोले रात भर भिगोएँ।', 'नमक के साथ 5–6 सीटी लगाएँ।', 'एक चम्मच तेल में प्याज़, अदरक-लहसुन, टमाटर और छोले मसाला भूनें।', 'छोले डालकर 10 मिनट पकाएँ, थोड़ा मैश करें।'],
    en: ['Soak the chana overnight.', 'Pressure cook with salt for 5–6 whistles.', 'In one spoon of oil, fry onion, ginger-garlic, tomato and chhole masala.', 'Add the chana, cook 10 minutes and mash a little.'],
  },
  'kala-chana-chaat': {
    hi: ['काले चने रात भर भिगोकर नमक के साथ 5 सीटी में उबालें।', 'पानी निकाल दें, ठंडा होने दें।', 'बारीक प्याज़, टमाटर, धनिया, नींबू, चाट मसाला मिलाएँ।'],
    en: ['Soak kala chana overnight and boil with salt for 5 whistles.', 'Drain and let it cool.', 'Mix in chopped onion, tomato, coriander, lemon and chaat masala.'],
  },
  'chhole-chaat': {
    hi: ['भीगे छोले नमक के साथ 5 सीटी में उबालें, पानी निकालें।', 'बारीक प्याज़, टमाटर, खीरा, धनिया डालें।', 'नींबू और चाट मसाला मिलाएँ।'],
    en: ['Boil soaked chana with salt for 5 whistles and drain.', 'Add chopped onion, tomato, cucumber and coriander.', 'Mix in lemon and chaat masala.'],
  },
  'sprouts-salad': {
    hi: ['अंकुरित मूंग को 3–4 मिनट भाप में या हल्का उबालें।', 'बारीक प्याज़, टमाटर, धनिया डालें।', 'नमक, नींबू और चाट मसाला मिलाएँ।'],
    en: ['Steam or lightly boil the sprouts for 3–4 minutes.', 'Add chopped onion, tomato and coriander.', 'Mix in salt, lemon and chaat masala.'],
  },
  'beetroot-carrot': {
    hi: ['चुकंदर और गाजर छीलकर छोटे टुकड़ों में काटें।', 'एक चम्मच तेल में जीरा और प्याज़ भूनें।', 'सब्ज़ी, नमक, हल्दी डालकर ढककर 10–12 मिनट पकाएँ।'],
    en: ['Peel and dice the beetroot and carrot small.', 'In one spoon of oil, fry cumin and onion.', 'Add the vegetables, salt and turmeric; cover and cook 10–12 minutes.'],
  },
  'beetroot-sabzi': {
    hi: ['चुकंदर छीलकर छोटे टुकड़ों में काटें।', 'एक चम्मच तेल में जीरा और प्याज़ भूनें।', 'चुकंदर, नमक डालें, थोड़ा पानी डालकर ढककर 12 मिनट पकाएँ।'],
    en: ['Peel and dice the beetroot small.', 'In one spoon of oil, fry cumin and onion.', 'Add beetroot and salt with a splash of water; cover and cook 12 minutes.'],
  },
  'baingan-bharta': {
    hi: ['बैंगन पर तेल लगाकर सीधी आँच पर भूनें, जब तक छिलका काला और अंदर नरम न हो।', 'छिलका उतारकर गूदा मैश करें।', 'एक चम्मच तेल में प्याज़, लहसुन, हरी मिर्च, टमाटर भूनें।', 'बैंगन और नमक डालकर 5 मिनट भूनें, धनिया डालें।'],
    en: ['Rub the baingan with oil and roast on the open flame until the skin is black and the inside soft.', 'Peel and mash the flesh.', 'In one spoon of oil, fry onion, garlic, green chilli and tomato.', 'Add the baingan and salt, cook 5 minutes, add coriander.'],
  },
  bhindi: {
    hi: ['भिंडी धोकर पूरी तरह सुखाएँ, फिर काटें।', 'एक चम्मच तेल में भिंडी खुली कड़ाही में धीमी आँच पर पकाएँ।', 'चिपचिपापन जाने पर प्याज़, नमक, हल्दी, अमचूर डालें।', 'ढकें नहीं, कुरकुरी होने तक चलाते रहें।'],
    en: ['Wash the bhindi and dry it fully before cutting.', 'Cook in one spoon of oil in an open pan on low heat.', 'When it stops being sticky, add onion, salt, turmeric and amchur.', 'Don’t cover; stir until crisp.'],
  },
  'aloo-beans': {
    hi: ['बीन्स और आलू छोटे टुकड़ों में काटें, आलू कम, बीन्स ज़्यादा।', 'एक चम्मच तेल में जीरा डालें, फिर सब्ज़ी।', 'नमक, हल्दी, धनिया पाउडर डालकर ढककर 12 मिनट पकाएँ।'],
    en: ['Cut beans and potato small; more beans than aloo.', 'Add cumin to one spoon of oil, then the vegetables.', 'Add salt, turmeric and coriander powder; cover and cook 12 minutes.'],
  },
  'patta-gobi-carrot': {
    hi: ['पत्ता गोभी बारीक और गाजर पतली काटें।', 'एक चम्मच तेल में जीरा, हरी मिर्च डालें।', 'सब्ज़ी, नमक, हल्दी डालकर तेज़ आँच पर 6–8 मिनट पकाएँ, थोड़ी कुरकुरी रहे।'],
    en: ['Shred the cabbage and cut the carrot thin.', 'Add cumin and green chilli to one spoon of oil.', 'Add the vegetables, salt and turmeric; cook on high 6–8 minutes, keep a little crunch.'],
  },
  'patta-gobi': {
    hi: ['पत्ता गोभी बारीक काटें।', 'एक चम्मच तेल में जीरा, हरी मिर्च डालें।', 'गोभी, मटर, नमक, हल्दी डालकर 8 मिनट पकाएँ।'],
    en: ['Shred the cabbage.', 'Add cumin and green chilli to one spoon of oil.', 'Add cabbage, peas, salt and turmeric; cook 8 minutes.'],
  },
  gobi: {
    hi: ['गोभी के छोटे फूल काटकर गरम नमक वाले पानी में धोएँ।', 'एक चम्मच तेल में जीरा, अदरक डालें।', 'गोभी, नमक, हल्दी डालकर ढककर 12 मिनट धीमी आँच पर पकाएँ।'],
    en: ['Cut small florets and rinse in warm salted water.', 'Add cumin and ginger to one spoon of oil.', 'Add gobi, salt and turmeric; cover and cook 12 minutes on low.'],
  },
  'gobi-peas': {
    hi: ['गोभी के छोटे फूल काटें।', 'एक चम्मच तेल में जीरा, प्याज़, टमाटर भूनें।', 'गोभी, मटर, नमक, हल्दी डालकर ढककर 12 मिनट पकाएँ।'],
    en: ['Cut the gobi into small florets.', 'In one spoon of oil, fry cumin, onion and tomato.', 'Add gobi, peas, salt and turmeric; cover and cook 12 minutes.'],
  },
  'broccoli-stirfry': {
    hi: ['ब्रोकली के फूल 2 मिनट उबलते पानी में डालकर निकालें।', 'एक चम्मच तेल में लहसुन हल्का भूनें।', 'ब्रोकली, शिमला मिर्च, नमक, काली मिर्च डालकर तेज़ आँच पर 4 मिनट चलाएँ।'],
    en: ['Blanch the broccoli florets for 2 minutes.', 'Lightly fry garlic in one spoon of oil.', 'Add broccoli, capsicum, salt and pepper; toss on high for 4 minutes.'],
  },
  'spinach-dal': {
    hi: ['मूंग दाल हल्दी, नमक के साथ 3 सीटी में पकाएँ।', 'पालक धोकर बारीक काटें।', 'एक चम्मच तेल में जीरा, लहसुन, टमाटर भूनें, पालक डालें।', 'दाल मिलाकर 3 मिनट उबालें।'],
    en: ['Cook the moong dal with turmeric and salt for 3 whistles.', 'Wash and chop the spinach.', 'In one spoon of oil, fry cumin, garlic and tomato; add spinach.', 'Mix in the dal and boil 3 minutes.'],
  },
  lauki: {
    hi: ['लौकी छीलकर छोटे टुकड़े करें।', 'एक चम्मच तेल में जीरा, टमाटर भूनें।', 'लौकी, नमक, हल्दी डालकर 2 सीटी लगाएँ या ढककर नरम होने तक पकाएँ।'],
    en: ['Peel the lauki and dice it.', 'In one spoon of oil, fry cumin and tomato.', 'Add lauki, salt and turmeric; 2 whistles, or cover and cook until soft.'],
  },
  'onion-capsicum': {
    hi: ['प्याज़ और शिमला मिर्च लंबे टुकड़ों में काटें।', 'एक चम्मच तेल में तेज़ आँच पर 3–4 मिनट भूनें।', 'नमक और काली मिर्च डालें।'],
    en: ['Slice onion and capsicum lengthwise.', 'Toss in one spoon of oil on high for 3–4 minutes.', 'Add salt and pepper.'],
  },
  'tomato-capsicum': {
    hi: ['टमाटर और शिमला मिर्च काटें।', 'एक चम्मच तेल में 3–4 मिनट भूनें।', 'नमक और थोड़ा मसाला डालें।'],
    en: ['Chop the tomato and capsicum.', 'Cook in one spoon of oil for 3–4 minutes.', 'Add salt and a pinch of masala.'],
  },
  'cucumber-tomato': {
    hi: ['खीरा और टमाटर छोटे टुकड़ों में काटें।', 'नमक, नींबू और भुना जीरा मिलाएँ।'],
    en: ['Dice the cucumber and tomato.', 'Mix in salt, lemon and roasted cumin.'],
  },
  salad: {
    hi: ['खीरा, टमाटर, प्याज़ काटें।', 'ऊपर से नमक और नींबू डालें, खाने से ठीक पहले।'],
    en: ['Cut cucumber, tomato and onion.', 'Add salt and lemon just before serving.'],
  },
  cucumber: {
    hi: ['खीरा धोकर छीलें और गोल या लंबे टुकड़े काटें।'],
    en: ['Wash, peel and slice the cucumber.'],
  },
  paneer: {
    hi: ['पनीर कसकर अलग रखें।', 'परोसते समय ऊपर डालें।'],
    en: ['Grate the paneer and keep it aside.', 'Sprinkle it on top when serving.'],
  },
  'paneer-bhurji': {
    hi: ['पनीर हाथ से मसलकर चूरा करें।', 'एक चम्मच तेल में जीरा, प्याज़, शिमला मिर्च, टमाटर भूनें।', 'हल्दी, नमक, थोड़ा गरम मसाला डालें।', 'पनीर डालकर 2–3 मिनट चलाएँ, ज़्यादा न पकाएँ।'],
    en: ['Crumble the paneer by hand.', 'In one spoon of oil, fry cumin, onion, capsicum and tomato.', 'Add turmeric, salt and a pinch of garam masala.', 'Add paneer and stir 2–3 minutes; don’t overcook.'],
  },
  'kadai-paneer': {
    hi: ['पनीर, प्याज़ और शिमला मिर्च चौकोर काटें।', 'एक चम्मच तेल में प्याज़, शिमला मिर्च तेज़ आँच पर 2 मिनट भूनें, निकाल लें।', 'उसी कड़ाही में टमाटर, अदरक-लहसुन, कड़ाही मसाला पकाएँ।', 'सब्ज़ी और पनीर मिलाकर 3 मिनट पकाएँ।'],
    en: ['Cut paneer, onion and capsicum into squares.', 'Toss onion and capsicum in one spoon of oil on high for 2 minutes; take out.', 'In the same pan cook tomato, ginger-garlic and kadai masala.', 'Add the vegetables and paneer back; cook 3 minutes.'],
  },
  'paneer-tikka': {
    hi: ['पनीर के टुकड़े दही, नमक, हल्दी, लाल मिर्च, टिक्का मसाला में 20 मिनट रखें।', 'तवे पर थोड़ा तेल लगाकर पनीर को सब तरफ़ से सुनहरा सेकें।', 'प्याज़ और शिमला मिर्च के साथ परोसें।'],
    en: ['Marinate paneer cubes in curd, salt, turmeric, chilli and tikka masala for 20 minutes.', 'Cook on a lightly oiled tawa until golden on all sides.', 'Serve with onion and capsicum.'],
  },
  'paneer-dip': {
    hi: ['पनीर, गाढ़ा दही और 4–5 भीगे काजू मिक्सी में डालें।', 'नमक, काली मिर्च, थोड़ा लहसुन डालकर चिकना पीस लें।'],
    en: ['Put paneer, thick curd and 4–5 soaked cashews in the mixer.', 'Add salt, pepper and a little garlic; blend smooth.'],
  },
  'soya-keema': {
    hi: ['सोया चंक्स गरम पानी में 10 मिनट उबालें, निचोड़कर मिक्सी में दरदरा पीसें।', 'एक चम्मच तेल में प्याज़, अदरक-लहसुन, टमाटर भूनें।', 'हल्दी, मिर्च, गरम मसाला, नमक डालें।', 'सोया और मटर डालकर 8 मिनट पकाएँ।'],
    en: ['Boil soya chunks 10 minutes, squeeze dry and pulse coarsely in the mixer.', 'In one spoon of oil, fry onion, ginger-garlic and tomato.', 'Add turmeric, chilli, garam masala and salt.', 'Add soya and peas; cook 8 minutes.'],
  },
  'soya-crispy': {
    hi: ['सोया चंक्स 10 मिनट उबालें, अच्छी तरह निचोड़ें।', 'नमक, मिर्च, चाट मसाला, थोड़ा बेसन मिलाएँ।', 'एक चम्मच तेल में तवे या कड़ाही पर कुरकुरा होने तक भूनें।'],
    en: ['Boil soya chunks 10 minutes and squeeze them well.', 'Toss with salt, chilli, chaat masala and a little besan.', 'Roast in one spoon of oil on a tawa until crisp.'],
  },
  'soya-cutlet': {
    hi: ['उबले सोया चंक्स पीसें, उबला आलू और कसी गाजर मिलाएँ।', 'नमक, मसाला डालकर छोटी टिक्की बनाएँ।', 'तवे पर थोड़ा तेल लगाकर दोनों तरफ़ सुनहरा सेकें।'],
    en: ['Mince boiled soya chunks; mix with boiled potato and grated carrot.', 'Add salt and masala; shape small patties.', 'Cook on a lightly oiled tawa until golden on both sides.'],
  },
  'egg-white': {
    hi: ['अंडे उबलते पानी में 10 मिनट उबालें।', 'ठंडे पानी में डालकर छीलें।', 'पीला हिस्सा निकाल दें, सिर्फ़ सफ़ेदी दें। ऊपर नमक-काली मिर्च।'],
    en: ['Boil the eggs for 10 minutes.', 'Cool in cold water and peel.', 'Remove the yolks; serve only the whites with salt and pepper.'],
  },
  'egg-whole': {
    hi: ['अंडे उबलते पानी में 10 मिनट उबालें।', 'ठंडे पानी में डालकर छीलें, नमक-काली मिर्च के साथ दें।'],
    en: ['Boil the eggs for 10 minutes.', 'Cool in cold water, peel, serve with salt and pepper.'],
  },
  'egg-white-bhurji': {
    hi: ['अंडे तोड़कर सिर्फ़ सफ़ेदी एक कटोरी में लें।', 'एक चम्मच तेल में प्याज़, टमाटर, हरी मिर्च भूनें।', 'सफ़ेदी, नमक, हल्दी डालकर लगातार चलाते हुए 2 मिनट पकाएँ।'],
    en: ['Crack the eggs and keep only the whites.', 'In one spoon of oil, fry onion, tomato and green chilli.', 'Add the whites, salt and turmeric; stir 2 minutes until set.'],
  },
  'besan-chilla': {
    hi: ['बेसन में नमक, अजवाइन, बारीक प्याज़, टमाटर, धनिया और पानी मिलाकर पतला घोल बनाएँ।', 'तवा गरम करके थोड़ा तेल लगाएँ, घोल फैलाएँ।', 'दोनों तरफ़ सुनहरा होने तक सेकें।'],
    en: ['Mix besan with salt, ajwain, chopped onion, tomato, coriander and water into a thin batter.', 'Lightly oil a hot tawa and spread the batter.', 'Cook both sides until golden.'],
  },
  'oats-milk': {
    hi: ['दूध गरम करें।', 'ओट्स डालकर 3–4 मिनट चलाते हुए पकाएँ।', 'चीनी न डालें; ऊपर फल या मेवे डाल सकते हैं।'],
    en: ['Heat the milk.', 'Add oats and cook 3–4 minutes, stirring.', 'No sugar; top with fruit or nuts if asked.'],
  },
  poha: {
    hi: ['पोहा छलनी में धोकर 5 मिनट रखें।', 'एक चम्मच तेल में राई, करी पत्ता, प्याज़, मटर भूनें।', 'हल्दी, नमक, पोहा डालकर 3 मिनट मिलाएँ।', 'नींबू और धनिया डालें।'],
    en: ['Rinse the poha in a strainer and rest 5 minutes.', 'In one spoon of oil, fry mustard seeds, curry leaves, onion and peas.', 'Add turmeric, salt and poha; mix for 3 minutes.', 'Finish with lemon and coriander.'],
  },
  upma: {
    hi: ['सूजी को सूखा हल्का भून लें।', 'एक चम्मच तेल में राई, करी पत्ता, प्याज़, गाजर भूनें।', 'दोगुना पानी और नमक डालकर उबालें।', 'सूजी धीरे-धीरे डालते हुए चलाएँ, 3 मिनट ढककर रखें।'],
    en: ['Dry-roast the suji lightly.', 'In one spoon of oil, fry mustard seeds, curry leaves, onion and carrot.', 'Add twice the water and salt; bring to a boil.', 'Stir in the suji slowly; cover for 3 minutes.'],
  },
  idli: {
    hi: ['इडली के साँचों पर थोड़ा तेल लगाएँ।', 'घोल भरकर 10–12 मिनट भाप में पकाएँ।', '2 मिनट ठंडा करके निकालें।'],
    en: ['Lightly oil the idli moulds.', 'Fill with batter and steam 10–12 minutes.', 'Rest 2 minutes, then take out.'],
  },
  dosa: {
    hi: ['तवा गरम करके पानी के छींटे से साफ़ करें।', 'एक कलछी घोल गोल-गोल पतला फैलाएँ।', 'किनारों पर थोड़ा तेल डालें, सुनहरा होने पर मोड़ें।'],
    en: ['Heat the tawa and wipe it with a splash of water.', 'Spread one ladle of batter thin in circles.', 'Drizzle a little oil at the edges; fold when golden.'],
  },
  paratha: {
    hi: ['उबले आलू मसलकर नमक, मिर्च, धनिया मिलाएँ।', 'आटे की लोई में भरावन भरकर हल्के हाथ से बेलें।', 'तवे पर कम तेल में दोनों तरफ़ सेकें।'],
    en: ['Mash boiled potato with salt, chilli and coriander.', 'Stuff a dough ball and roll gently.', 'Cook both sides on the tawa with very little oil.'],
  },
  buttermilk: {
    hi: ['दही में दोगुना ठंडा पानी डालकर फेंटें।', 'नमक, भुना जीरा, पुदीना डालें।'],
    en: ['Whisk the curd with twice the cold water.', 'Add salt, roasted cumin and mint.'],
  },
  'watermelon-juice': {
    hi: ['तरबूज़ के बीज निकालें।', 'मिक्सी में पीसें, छानें नहीं, गूदा रहने दें।', 'चीनी न डालें।'],
    en: ['Remove the seeds.', 'Blend; don’t strain, keep the pulp.', 'No sugar.'],
  },
  'lemon-water': {
    hi: ['एक गिलास पानी में आधा नींबू निचोड़ें।', 'चुटकी भर नमक डालें, चीनी नहीं।'],
    en: ['Squeeze half a lemon into a glass of water.', 'Add a pinch of salt, no sugar.'],
  },
}
