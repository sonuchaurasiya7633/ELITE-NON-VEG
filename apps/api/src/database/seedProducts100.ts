export interface CatalogSeedSpec {
  cat: string;
  name: string;
  shortDesc: string;
  basePrice500: number; // in rupees
  mrp500: number;
  img: string;
  flags?: {
    featured?: boolean;
    bestSeller?: boolean;
    freshCatch?: boolean;
    prebook?: boolean;
    newArrival?: boolean;
    rtc?: boolean;
    trending?: boolean;
    offer?: boolean;
    recommended?: boolean;
  };
  cuts?: string[];
  rating?: number;
  reviews?: number;
}

const IMG = {
  chicken1: '/images/explore-chicken.jpg',
  chicken2: '/images/boneless-banner.jpg',
  chicken3: '/images/chicken-fresh-poster.jpg',
  mutton1: '/images/explore-mutton.jpg',
  mutton2: '/images/mutton-fresh-poster.jpg',
  mutton3: '/images/quality-mutton.jpg',
  fish1: '/images/fish-fresh-poster.jpg',
  fish2: '/images/explore-fresh-water-fish.jpg',
  fish3: '/images/fish-banner.jpg',
  seafood1: '/images/explore-sea-food.jpg',
  prawns1: '/images/explore-prawns.jpg',
  crab1: '/images/explore-crabs.jpg',
  rtc1: '/images/showcase-chicken-tikka.jpg',
  rtc2: '/images/showcase-malai-chicken-tikka.jpg',
  fry1: '/images/explore-ready-to-fry.jpg',
  cooked1: '/images/starters-banner.jpg',
  cooked2: '/images/all-banner.jpg',
  pickle1: '/images/showcase-chicken-pickle.jpg',
};

export const DEMO_PRODUCTS_114: CatalogSeedSpec[] = [
  // ==================== CHICKEN (18) ====================
  { cat: 'chicken', name: 'Chicken Biryani Cuts', shortDesc: 'Large juicy bone-in pieces precision-cut for authentic Hyderabadi Dum Biryani.', basePrice500: 149, mrp500: 189, img: IMG.chicken1, flags: { featured: true, bestSeller: true, trending: true, recommended: true }, cuts: ['biryani-cut', 'curry-cut', 'skinless'], rating: 4.9, reviews: 248 },
  { cat: 'chicken', name: 'Chicken Curry Cut (Skinless)', shortDesc: 'Tender mixed bone-in & boneless pieces trimmed clean for everyday home curries.', basePrice500: 139, mrp500: 175, img: IMG.chicken3, flags: { bestSeller: true, trending: true, recommended: true, offer: true }, cuts: ['curry-cut', 'skinless'], rating: 4.8, reviews: 312 },
  { cat: 'chicken', name: 'Chicken Curry Cut (With Skin)', shortDesc: 'Rich flavourful skin-on chicken curry pieces for traditional gravy & roast.', basePrice500: 129, mrp500: 165, img: IMG.chicken1, flags: { offer: true }, cuts: ['curry-cut'], rating: 4.7, reviews: 142 },
  { cat: 'chicken', name: 'Chicken Boneless Breast', shortDesc: 'Lean, high-protein skinless boneless breast ideal for grilling, salads & tikkas.', basePrice500: 229, mrp500: 275, img: IMG.chicken2, flags: { featured: true, bestSeller: true, recommended: true }, cuts: ['boneless', 'curry-cut'], rating: 4.9, reviews: 194 },
  { cat: 'chicken', name: 'Chicken Boneless Thighs', shortDesc: 'Juicy dark-meat boneless thighs that stay succulent in grills, stir-fries & curries.', basePrice500: 239, mrp500: 285, img: IMG.chicken2, flags: { trending: true, recommended: true }, cuts: ['boneless'], rating: 4.8, reviews: 118 },
  { cat: 'chicken', name: 'Chicken Drumsticks (Tangdi)', shortDesc: 'Meaty whole chicken legs scored for deep tandoori & oven marinades.', basePrice500: 199, mrp500: 245, img: IMG.chicken3, flags: { bestSeller: true, offer: true }, cuts: ['skinless', 'whole'], rating: 4.8, reviews: 166 },
  { cat: 'chicken', name: 'Chicken Lollipops (Frenched)', shortDesc: 'Party-ready frenched wingettes trimmed cleanly for crispy Indo-Chinese starters.', basePrice500: 219, mrp500: 265, img: IMG.chicken3, flags: { trending: true, newArrival: true }, cuts: ['whole'], rating: 4.9, reviews: 135 },
  { cat: 'chicken', name: 'Chicken Wings (Skin-On)', shortDesc: 'Plump juicy chicken wings perfect for smoky BBQ, buffalo glaze & air-frying.', basePrice500: 169, mrp500: 210, img: IMG.chicken1, flags: { offer: true }, cuts: ['whole'], rating: 4.7, reviews: 89 },
  { cat: 'chicken', name: 'Country Chicken (Natu Kodi) Curry Cut', shortDesc: 'Authentic farm-reared country chicken with rich aroma for spicy Natu Kodi pulusu.', basePrice500: 329, mrp500: 389, img: IMG.chicken1, flags: { featured: true, bestSeller: true, trending: true }, cuts: ['curry-cut', 'biryani-cut'], rating: 4.9, reviews: 210 },
  { cat: 'chicken', name: 'Whole Dressed Chicken (Skinless)', shortDesc: 'Cleaned whole bird ideal for tandoori roast, Mandi & family feasts.', basePrice500: 145, mrp500: 180, img: IMG.chicken3, cuts: ['whole', 'skinless'], rating: 4.7, reviews: 76 },
  { cat: 'chicken', name: 'Chicken Keema (Fresh Mince)', shortDesc: 'Finely minced lean boneless chicken for kebabs, meatballs, keema pav & cutlets.', basePrice500: 249, mrp500: 299, img: IMG.chicken2, flags: { recommended: true }, cuts: ['boneless'], rating: 4.8, reviews: 104 },
  { cat: 'chicken', name: 'Chicken Tikka Boneless Cubes', shortDesc: 'Uniform 1.5-inch boneless breast & thigh cubes ready for skewers.', basePrice500: 245, mrp500: 295, img: IMG.chicken2, flags: { newArrival: true }, cuts: ['boneless'], rating: 4.8, reviews: 64 },
  { cat: 'chicken', name: 'Chicken Liver (Fresh Cleaned)', shortDesc: 'Nutrient-rich fresh chicken liver thoroughly cleaned for pepper fry & roast.', basePrice500: 99, mrp500: 129, img: IMG.chicken1, flags: { offer: true }, cuts: ['curry-cut'], rating: 4.6, reviews: 58 },
  { cat: 'chicken', name: 'Chicken Gizzard (Cleaned)', shortDesc: 'Hygienically cleaned tender gizzards for spicy dry fry & tawa masala.', basePrice500: 119, mrp500: 149, img: IMG.chicken1, cuts: ['curry-cut'], rating: 4.6, reviews: 41 },
  { cat: 'chicken', name: 'Chicken Soup Bones & Stock Pack', shortDesc: 'Collagen-rich fresh chicken bones for nourishing clear soups & broths.', basePrice500: 89, mrp500: 115, img: IMG.chicken3, cuts: ['curry-cut'], rating: 4.7, reviews: 52 },
  { cat: 'chicken', name: 'Chicken Shawarma Strips', shortDesc: 'Thinly sliced tender boneless chicken strips ready for wraps & stir-fries.', basePrice500: 239, mrp500: 289, img: IMG.chicken2, flags: { newArrival: true, trending: true }, cuts: ['boneless'], rating: 4.8, reviews: 73 },
  { cat: 'chicken', name: 'Tandoori Chicken Half-Cut', shortDesc: 'Classic 4-piece bone-in tandoori cut scored for deep spice absorption.', basePrice500: 159, mrp500: 199, img: IMG.chicken3, cuts: ['skinless', 'whole'], rating: 4.8, reviews: 82 },
  { cat: 'chicken', name: 'Chicken Family Biryani Combo Cut', shortDesc: 'Generous mix of leg, thigh & breast biryani cuts for weekend gatherings.', basePrice500: 155, mrp500: 195, img: IMG.chicken1, flags: { offer: true, recommended: true }, cuts: ['biryani-cut'], rating: 4.9, reviews: 95 },

  // ==================== MUTTON & GOAT MEAT (14) ====================
  { cat: 'mutton', name: 'Mutton Biryani & Curry Cuts (Tender Goat)', shortDesc: 'Juicy shoulder & rib goat cuts expertly butchered for Hyderabadi Dum Biryani.', basePrice500: 459, mrp500: 519, img: IMG.mutton1, flags: { featured: true, bestSeller: true, trending: true, recommended: true }, cuts: ['biryani-cut', 'curry-cut', 'boneless'], rating: 4.9, reviews: 284 },
  { cat: 'mutton', name: 'Goat Curry Cut (Rich Bone-In)', shortDesc: 'Balanced meat-to-bone tender goat pieces for slow-simmered Sunday curries.', basePrice500: 449, mrp500: 499, img: IMG.mutton2, flags: { bestSeller: true, offer: true }, cuts: ['curry-cut'], rating: 4.9, reviews: 218 },
  { cat: 'mutton', name: 'Mutton Boneless Cubes (Tender)', shortDesc: 'Hand-trimmed lean goat boneless cubes for Rogan Josh, Haleem & kebabs.', basePrice500: 549, mrp500: 619, img: IMG.mutton1, flags: { featured: true, recommended: true }, cuts: ['boneless'], rating: 4.9, reviews: 162 },
  { cat: 'mutton', name: 'Mutton Shoulder (Dast) Cut', shortDesc: 'Succulent, marbled goat shoulder pieces prized for melt-in-mouth tenderness.', basePrice500: 489, mrp500: 549, img: IMG.mutton2, flags: { trending: true }, cuts: ['curry-cut', 'biryani-cut'], rating: 4.9, reviews: 129 },
  { cat: 'mutton', name: 'Mutton Chops & Ribs (Chaap)', shortDesc: 'Meaty rib chops ideal for smoky masala chaap, tawa fry & grilled starters.', basePrice500: 499, mrp500: 559, img: IMG.mutton3, flags: { bestSeller: true, trending: true }, cuts: ['curry-cut', 'whole'], rating: 4.8, reviews: 147 },
  { cat: 'mutton', name: 'Fresh Mutton Keema (Goat Mince)', shortDesc: 'Double-minced lean goat keema for seekh kebabs, keema matar & lukhmi.', basePrice500: 529, mrp500: 599, img: IMG.mutton1, flags: { recommended: true }, cuts: ['boneless'], rating: 4.9, reviews: 131 },
  { cat: 'mutton', name: 'Goat Paya (Trotters Cleaned)', shortDesc: 'Flame-cleaned, ready-to-cook goat trotters for rich Hyderabadi Nahari & soup.', basePrice500: 349, mrp500: 419, img: IMG.mutton2, flags: { offer: true }, cuts: ['curry-cut'], rating: 4.8, reviews: 96 },
  { cat: 'mutton', name: 'Mutton Nalli (Marrow Bones)', shortDesc: 'Rich bone-marrow shanks for Nalli Nihari and slow-cooked royal gravies.', basePrice500: 469, mrp500: 529, img: IMG.mutton3, flags: { newArrival: true, trending: true }, cuts: ['biryani-cut'], rating: 4.9, reviews: 88 },
  { cat: 'mutton', name: 'Goat Liver (Kaleji Fresh)', shortDesc: 'Freshly trimmed goat liver cubes for spicy tawa kaleji & breakfast fry.', basePrice500: 419, mrp500: 479, img: IMG.mutton1, cuts: ['curry-cut'], rating: 4.7, reviews: 74 },
  { cat: 'mutton', name: 'Goat Brain (Bheja Fresh)', shortDesc: 'Delicate, thoroughly cleaned goat bheja packed chilled for Hyderabadi bheja fry.', basePrice500: 299, mrp500: 349, img: IMG.mutton2, cuts: ['whole'], rating: 4.8, reviews: 63 },
  { cat: 'mutton', name: 'Mutton Raan (Whole Hind Leg)', shortDesc: 'Whole tender goat leg trimmed for royal roasted Raan & festive feasts.', basePrice500: 519, mrp500: 589, img: IMG.mutton3, flags: { newArrival: true }, cuts: ['whole'], rating: 4.9, reviews: 51 },
  { cat: 'mutton', name: 'Mutton Soup Bones (Marag Cut)', shortDesc: 'Flavourful tender bones with meat for authentic Hyderabadi Marag soup.', basePrice500: 329, mrp500: 389, img: IMG.mutton2, flags: { offer: true }, cuts: ['curry-cut'], rating: 4.8, reviews: 67 },
  { cat: 'mutton', name: 'Lamb Rib Chops (Premium)', shortDesc: 'Tender young lamb rack chops ideal for herb-crusted pan searing & grills.', basePrice500: 579, mrp500: 649, img: IMG.mutton3, flags: { featured: true, newArrival: true }, cuts: ['whole'], rating: 4.9, reviews: 59 },
  { cat: 'mutton', name: 'Mutton Gongura Special Cut', shortDesc: 'Medium bone-in goat cuts selected specifically for Andhra Gongura Mutton.', basePrice500: 469, mrp500: 529, img: IMG.mutton1, flags: { recommended: true }, cuts: ['curry-cut'], rating: 4.8, reviews: 83 },

  // ==================== FRESHWATER FISH (10) ====================
  { cat: 'freshwater-fish', name: 'Freshwater Rohu Fish Cuts', shortDesc: 'Sweet-water Rohu descaled, gutted & cut for traditional fish pulusu & fry.', basePrice500: 179, mrp500: 219, img: IMG.fish2, flags: { freshCatch: true, prebook: true, bestSeller: true, offer: true }, cuts: ['curry-cut', 'steaks'], rating: 4.8, reviews: 154 },
  { cat: 'freshwater-fish', name: 'Rohu Bengali Steaks (Gada & Peti)', shortDesc: 'Thick uniform Rohu steaks ideal for mustard Macher Jhol & crisp pan fry.', basePrice500: 199, mrp500: 239, img: IMG.fish2, flags: { freshCatch: true, prebook: true }, cuts: ['steaks'], rating: 4.8, reviews: 92 },
  { cat: 'freshwater-fish', name: 'Katla Fish Curry Cut', shortDesc: 'Meaty river Katla with sweet flesh, descaled & cut cleanly on order.', basePrice500: 189, mrp500: 229, img: IMG.fish2, flags: { freshCatch: true, prebook: true, recommended: true }, cuts: ['curry-cut', 'steaks'], rating: 4.7, reviews: 112 },
  { cat: 'freshwater-fish', name: 'Murrel / Korameenu (Live-Fresh)', shortDesc: 'Prized Telangana Korameenu with firm boneless-feel flesh for authentic pulusu.', basePrice500: 429, mrp500: 499, img: '/images/live-murrel.jpg', flags: { featured: true, freshCatch: true, prebook: true, trending: true }, cuts: ['curry-cut', 'steaks', 'fillet'], rating: 4.9, reviews: 168 },
  { cat: 'freshwater-fish', name: 'Basa Boneless Fish Fillet', shortDesc: 'Mild, buttery white boneless fillets ready for Apollo fish, fingers & grill.', basePrice500: 259, mrp500: 319, img: IMG.fish3, flags: { bestSeller: true, offer: true, recommended: true }, cuts: ['fillet'], rating: 4.8, reviews: 143 },
  { cat: 'freshwater-fish', name: 'Tilapia Whole Cleaned', shortDesc: 'Fresh sweet-water Tilapia descaled, gutted & scored for whole tawa fry.', basePrice500: 169, mrp500: 205, img: IMG.fish2, flags: { freshCatch: true }, cuts: ['whole', 'curry-cut'], rating: 4.6, reviews: 54 },
  { cat: 'freshwater-fish', name: 'Pabda Whole River Fish', shortDesc: 'Delicate butter-soft Pabda cleaned for classic Bengali Shorshe Pabda.', basePrice500: 349, mrp500: 409, img: IMG.fish2, flags: { freshCatch: true, prebook: true, newArrival: true }, cuts: ['whole'], rating: 4.8, reviews: 47 },
  { cat: 'freshwater-fish', name: 'Pangasius Boneless Cubes', shortDesc: 'Soft boneless river fish cubes trimmed for quick curries & fish tikka.', basePrice500: 229, mrp500: 279, img: IMG.fish3, flags: { offer: true }, cuts: ['fillet'], rating: 4.7, reviews: 61 },
  { cat: 'freshwater-fish', name: 'Singara (River Catfish) Curry Cut', shortDesc: 'Single-bone sweet river Singara ideal for North Indian fish curry.', basePrice500: 319, mrp500: 369, img: IMG.fish1, flags: { freshCatch: true, prebook: true }, cuts: ['curry-cut', 'steaks'], rating: 4.7, reviews: 39 },
  { cat: 'freshwater-fish', name: 'Katla Fish Head (Muri Ghonto)', shortDesc: 'Cleaned fresh Katla head split cleanly for traditional fish head curry & dal.', basePrice500: 149, mrp500: 189, img: IMG.fish2, flags: { freshCatch: true }, cuts: ['curry-cut'], rating: 4.7, reviews: 44 },

  // ==================== SEAWATER FISH (12) ====================
  { cat: 'seawater-fish', name: 'Seer Fish / Vanjaram (King Fish) Steaks', shortDesc: 'Premium coastal Vanjaram steaks — firm white flesh, single centre bone, pre-bookable daily.', basePrice500: 649, mrp500: 749, img: IMG.fish1, flags: { featured: true, freshCatch: true, prebook: true, bestSeller: true, trending: true, recommended: true }, cuts: ['steaks', 'fillet', 'curry-cut'], rating: 4.9, reviews: 236 },
  { cat: 'seawater-fish', name: 'Vanjaram Boneless Fish Fillet', shortDesc: 'Skinless boneless King Fish fillets hand-sliced for pan-searing & fish tikka.', basePrice500: 729, mrp500: 829, img: IMG.fish3, flags: { freshCatch: true, prebook: true, newArrival: true }, cuts: ['fillet'], rating: 4.9, reviews: 87 },
  { cat: 'seawater-fish', name: 'White Pomfret (Whole / Steaks)', shortDesc: 'Silvery coastal White Pomfret with delicate sweet flavour for tandoor & tawa fry.', basePrice500: 689, mrp500: 789, img: IMG.fish1, flags: { featured: true, freshCatch: true, prebook: true, trending: true }, cuts: ['whole', 'steaks'], rating: 4.9, reviews: 149 },
  { cat: 'seawater-fish', name: 'Black Pomfret (Halwa) Steaks', shortDesc: 'Meaty coastal Black Pomfret steaks perfect for spicy Goan & Andhra fry.', basePrice500: 680, mrp500: 680, img: IMG.fish1, flags: { freshCatch: true, prebook: true }, cuts: ['steaks', 'curry-cut'], rating: 4.8, reviews: 98 },
  { cat: 'seawater-fish', name: 'Indian Salmon (Rawas) Steaks', shortDesc: 'Omega-3 rich coastal Rawas with buttery flaky texture for grilling & curries.', basePrice500: 589, mrp500: 679, img: IMG.fish3, flags: { featured: true, freshCatch: true, prebook: true, recommended: true }, cuts: ['steaks', 'fillet'], rating: 4.9, reviews: 114 },
  { cat: 'seawater-fish', name: 'Norwegian Salmon Fillet (Chilled)', shortDesc: 'Premium chilled pink salmon fillets ideal for sushi-grade searing & baked lemon butter.', basePrice500: 1199, mrp500: 1399, img: IMG.fish3, flags: { featured: true, newArrival: true, trending: true }, cuts: ['fillet'], rating: 4.9, reviews: 76 },
  { cat: 'seawater-fish', name: 'Red Snapper (Rane) Fillets', shortDesc: 'Sweet nutty coastal Red Snapper cleaned & sliced for pan roast & moilee.', basePrice500: 449, mrp500: 519, img: IMG.fish1, flags: { freshCatch: true, prebook: true }, cuts: ['fillet', 'steaks'], rating: 4.8, reviews: 62 },
  { cat: 'seawater-fish', name: 'Indian Mackerel (Bangda) Whole', shortDesc: 'Fresh coastal Bangda gutted & scored for fiery masala fry & Konkan curry.', basePrice500: 219, mrp500: 269, img: IMG.fish2, flags: { freshCatch: true, prebook: true, offer: true }, cuts: ['whole', 'curry-cut'], rating: 4.7, reviews: 121 },
  { cat: 'seawater-fish', name: 'Yellowfin Tuna Steaks', shortDesc: 'High-protein meaty coastal Tuna steaks for pepper grill & Kerala curry.', basePrice500: 349, mrp500: 419, img: IMG.fish3, flags: { freshCatch: true, prebook: true }, cuts: ['steaks'], rating: 4.7, reviews: 53 },
  { cat: 'seawater-fish', name: 'Coastal Sardines (Mathi / Tarli)', shortDesc: 'Omega-3 rich small coastal sardines cleaned cleanly for crisp rava fry.', basePrice500: 189, mrp500: 229, img: IMG.fish2, flags: { freshCatch: true }, cuts: ['whole'], rating: 4.7, reviews: 69 },
  { cat: 'seawater-fish', name: 'Barracuda (Sheela) Steaks', shortDesc: 'Firm meaty coastal Barracuda steaks that hold shape beautifully in masala fry.', basePrice500: 329, mrp500: 389, img: IMG.fish1, flags: { freshCatch: true, prebook: true }, cuts: ['steaks', 'curry-cut'], rating: 4.8, reviews: 48 },
  { cat: 'seawater-fish', name: 'Silver Anchovies (Nethili) Cleaned', shortDesc: 'Headless, gutted coastal Nethili ready for crunchy golden fry & dry masala.', basePrice500: 249, mrp500: 299, img: IMG.fish2, flags: { freshCatch: true, newArrival: true }, cuts: ['whole'], rating: 4.8, reviews: 71 },

  // ==================== SEAFOOD (8) ====================
  { cat: 'seafood', name: 'Cleaned Squid Rings (Calamari)', shortDesc: 'Tender coastal squid sliced into uniform rings for crispy calamari & pepper roast.', basePrice500: 389, mrp500: 459, img: IMG.seafood1, flags: { freshCatch: true, prebook: true, trending: true }, cuts: ['cleaned-deveined'], rating: 4.8, reviews: 84 },
  { cat: 'seafood', name: 'Whole Cleaned Squid Tubes', shortDesc: 'Deskinned whole squid tubes ideal for stuffed masala squid & grilling.', basePrice500: 369, mrp500: 439, img: IMG.seafood1, flags: { freshCatch: true, prebook: true }, cuts: ['cleaned-deveined'], rating: 4.7, reviews: 46 },
  { cat: 'seafood', name: 'Coastal Rock Lobster (Whole)', shortDesc: 'Luxury sweet-meat coastal lobster pre-bookable for butter garlic grill & thermidor.', basePrice500: 1299, mrp500: 1499, img: IMG.seafood1, flags: { featured: true, freshCatch: true, prebook: true, newArrival: true }, cuts: ['whole'], rating: 4.9, reviews: 38 },
  { cat: 'seafood', name: 'Baby Octopus (Cleaned)', shortDesc: 'Tender coastal baby octopus thoroughly cleaned for spicy stir-fry & grills.', basePrice500: 449, mrp500: 529, img: IMG.seafood1, flags: { freshCatch: true, newArrival: true }, cuts: ['cleaned-deveined'], rating: 4.7, reviews: 29 },
  { cat: 'seafood', name: 'Green Shell Mussels (Kallummakaya)', shortDesc: 'Fresh coastal mussels scrubbed clean for Malabar masala & garlic white-sauce.', basePrice500: 299, mrp500: 359, img: IMG.seafood1, flags: { freshCatch: true, prebook: true }, cuts: ['whole'], rating: 4.8, reviews: 41 },
  { cat: 'seafood', name: 'Coastal Clams (Tisrya) Cleaned', shortDesc: 'Sweet coastal clams for Konkan sukkha & spicy coconut stir-fry.', basePrice500: 279, mrp500: 339, img: IMG.seafood1, flags: { freshCatch: true }, cuts: ['whole'], rating: 4.7, reviews: 33 },
  { cat: 'seafood', name: 'Mixed Coastal Seafood Platter Pack', shortDesc: 'Chef-curated mix of prawns, squid rings & fish cubes for seafood pasta & pulao.', basePrice500: 549, mrp500: 649, img: IMG.seafood1, flags: { featured: true, offer: true, recommended: true }, cuts: ['cleaned-deveined'], rating: 4.9, reviews: 67 },
  { cat: 'seafood', name: 'Cuttlefish Fillet Strips', shortDesc: 'Thick meaty cuttlefish strips cleaned and scored for coastal pepper fry.', basePrice500: 399, mrp500: 469, img: IMG.seafood1, flags: { freshCatch: true }, cuts: ['cleaned-deveined'], rating: 4.7, reviews: 27 },

  // ==================== PRAWNS (10) ====================
  { cat: 'prawns', name: 'Big White Prawns (Cleaned & Deveined)', shortDesc: 'Plump, sweet coastal white prawns deveined with zero water-glazing weight tricks.', basePrice500: 579, mrp500: 669, img: IMG.prawns1, flags: { featured: true, freshCatch: true, prebook: true, bestSeller: true, trending: true, recommended: true }, cuts: ['cleaned-deveined', 'whole'], rating: 4.9, reviews: 215 },
  { cat: 'prawns', name: 'Jumbo Tiger Prawns (Shell-On / Deveined)', shortDesc: 'Showstopper giant coastal Tiger Prawns ideal for charcoal BBQ & butter garlic.', basePrice500: 799, mrp500: 919, img: '/images/prawns-fresh-poster.jpg', flags: { featured: true, freshCatch: true, prebook: true, trending: true }, cuts: ['cleaned-deveined', 'whole'], rating: 4.9, reviews: 164 },
  { cat: 'prawns', name: 'Medium White Prawns (Curry Ready)', shortDesc: 'Juicy medium prawns peeled & deveined for prawn iguru, masala & biryani.', basePrice500: 449, mrp500: 519, img: IMG.prawns1, flags: { bestSeller: true, offer: true, recommended: true }, cuts: ['cleaned-deveined'], rating: 4.8, reviews: 178 },
  { cat: 'prawns', name: 'Small Coastal Prawns (Peeled)', shortDesc: 'Sweet tiny coastal prawns ideal for prawn fry, podi & traditional curries.', basePrice500: 339, mrp500: 399, img: IMG.prawns1, flags: { freshCatch: true, offer: true }, cuts: ['cleaned-deveined'], rating: 4.7, reviews: 92 },
  { cat: 'prawns', name: 'Butterfly Tail-On Prawns', shortDesc: 'Deveined tail-on prawns butterflied for golden tempura, batter fry & grills.', basePrice500: 599, mrp500: 699, img: IMG.prawns1, flags: { newArrival: true, trending: true }, cuts: ['cleaned-deveined'], rating: 4.9, reviews: 79 },
  { cat: 'prawns', name: 'Freshwater Scampi Prawns (Big)', shortDesc: 'Rich sweet-water giant scampi prawns prized for Bengali Chingri Malai Curry.', basePrice500: 649, mrp500: 749, img: IMG.prawns1, flags: { freshCatch: true, prebook: true }, cuts: ['whole', 'cleaned-deveined'], rating: 4.8, reviews: 64 },
  { cat: 'prawns', name: 'Tiger Prawns (Medium Deveined)', shortDesc: 'Crisp-textured striped tiger prawns peeled cleanly for stir-fry & pulao.', basePrice500: 629, mrp500: 729, img: IMG.prawns1, flags: { freshCatch: true, prebook: true }, cuts: ['cleaned-deveined'], rating: 4.8, reviews: 88 },
  { cat: 'prawns', name: 'Whole Head-On Sea Prawns', shortDesc: 'Flavour-packed whole coastal prawns for authentic rich seafood stock & roast.', basePrice500: 419, mrp500: 489, img: IMG.prawns1, flags: { freshCatch: true }, cuts: ['whole'], rating: 4.7, reviews: 51 },
  { cat: 'prawns', name: 'Prawn Biryani Special Pack', shortDesc: 'Uniform large deveined prawns sized for fragrant Hyderabadi Prawn Biryani.', basePrice500: 549, mrp500: 639, img: IMG.prawns1, flags: { recommended: true }, cuts: ['cleaned-deveined'], rating: 4.9, reviews: 72 },
  { cat: 'prawns', name: 'Party Jumbo Prawn Grill Pack', shortDesc: 'Extra-large deveined prawns prepped for weekend skewers & garlic butter grill.', basePrice500: 769, mrp500: 889, img: IMG.prawns1, flags: { offer: true, newArrival: true }, cuts: ['cleaned-deveined'], rating: 4.9, reviews: 57 },

  // ==================== CRAB (6) ====================
  { cat: 'crab', name: 'Coastal Blue Sea Crab (Cleaned)', shortDesc: 'Sweet, meaty coastal blue crabs cleaned & halved for fiery pepper fry & curry.', basePrice500: 469, mrp500: 549, img: IMG.crab1, flags: { freshCatch: true, prebook: true, bestSeller: true }, cuts: ['cleaned-deveined', 'whole'], rating: 4.8, reviews: 94 },
  { cat: 'crab', name: 'Live-Fresh Mud Crab (Large)', shortDesc: 'Meaty mangrove mud crabs prized for rich Chettinad crab masala & butter garlic.', basePrice500: 649, mrp500: 749, img: '/images/crabs-banner.jpg', flags: { featured: true, freshCatch: true, prebook: true, trending: true }, cuts: ['cleaned-deveined', 'whole'], rating: 4.9, reviews: 81 },
  { cat: 'crab', name: 'Three-Spot Coastal Crab', shortDesc: 'Delicate sweet coastal crab ideal for coastal soup & coconut curry.', basePrice500: 389, mrp500: 459, img: IMG.crab1, flags: { freshCatch: true, offer: true }, cuts: ['cleaned-deveined'], rating: 4.7, reviews: 45 },
  { cat: 'crab', name: 'Soft-Shell Crab (Cleaned)', shortDesc: 'Whole edible crispy-fry coastal soft-shell crab for gourmet starters.', basePrice500: 699, mrp500: 799, img: IMG.crab1, flags: { newArrival: true, freshCatch: true }, cuts: ['whole'], rating: 4.8, reviews: 32 },
  { cat: 'crab', name: 'Cracked Mud Crab Claws', shortDesc: 'Heavy meat-filled mud crab claws pre-cracked for effortless pepper roast.', basePrice500: 589, mrp500: 679, img: IMG.crab1, flags: { freshCatch: true, prebook: true }, cuts: ['cleaned-deveined'], rating: 4.9, reviews: 56 },
  { cat: 'crab', name: 'Crab Soup & Rasam Cut Pack', shortDesc: 'Fresh crushed & cleaned coastal crab pack for nourishing spicy crab rasam.', basePrice500: 349, mrp500: 419, img: IMG.crab1, flags: { freshCatch: true }, cuts: ['curry-cut'], rating: 4.8, reviews: 49 },

  // ==================== READY-TO-COOK (12) ====================
  { cat: 'ready-to-cook', name: 'Hyderabadi Tandoori Chicken Tikka (RTC)', shortDesc: 'Boneless chicken marinated in hung curd, Kashmiri chilli & roasted spices. Ready in 12 mins.', basePrice500: 279, mrp500: 339, img: IMG.rtc1, flags: { featured: true, bestSeller: true, trending: true, rtc: true, recommended: true }, rating: 4.9, reviews: 186 },
  { cat: 'ready-to-cook', name: 'Creamy Malai Chicken Kebab (RTC)', shortDesc: 'Velvety cashew, cream & cardamom marinated boneless chicken for pan or air-fryer.', basePrice500: 299, mrp500: 359, img: IMG.rtc2, flags: { bestSeller: true, rtc: true, recommended: true }, rating: 4.9, reviews: 142 },
  { cat: 'ready-to-cook', name: 'Hariyali Mint Chicken Tikka (RTC)', shortDesc: 'Fresh coriander, mint & green chilli marinated tender cubes. Zero artificial colour.', basePrice500: 269, mrp500: 329, img: '/images/showcase-hariyali-chicken-tikka.jpg', flags: { rtc: true, offer: true }, rating: 4.8, reviews: 98 },
  { cat: 'ready-to-cook', name: 'Peri-Peri Spicy Drumsticks (RTC)', shortDesc: 'Fiery bird-eye chilli & citrus marinated tangdi ready for oven or grill.', basePrice500: 289, mrp500: 349, img: IMG.rtc2, flags: { rtc: true, trending: true, newArrival: true }, rating: 4.8, reviews: 112 },
  { cat: 'ready-to-cook', name: 'Afghani Stuffed Tangdi (RTC)', shortDesc: 'Rich white-pepper & cream marinated chicken legs ready to roast in 15 mins.', basePrice500: 319, mrp500: 379, img: IMG.rtc2, flags: { rtc: true, newArrival: true }, rating: 4.9, reviews: 67 },
  { cat: 'ready-to-cook', name: 'Amritsari Ajwain Fish Tikka (RTC)', shortDesc: 'Boneless fish cubes coated in tangy carom-seed & gram-flour Punjabi marinade.', basePrice500: 369, mrp500: 439, img: IMG.rtc1, flags: { rtc: true, trending: true }, rating: 4.8, reviews: 84 },
  { cat: 'ready-to-cook', name: 'Smoky Tandoori Prawns (RTC)', shortDesc: 'Large deveined prawns marinated in smoky tandoori masala. Pan-sear in 6 mins.', basePrice500: 549, mrp500: 639, img: IMG.prawns1, flags: { featured: true, rtc: true, newArrival: true }, rating: 4.9, reviews: 91 },
  { cat: 'ready-to-cook', name: 'Old Delhi Mutton Seekh Kebab (RTC)', shortDesc: 'Skewered spiced goat keema kebabs ready to pan-grill with butter in 8 mins.', basePrice500: 479, mrp500: 559, img: IMG.rtc2, flags: { bestSeller: true, rtc: true, recommended: true }, rating: 4.9, reviews: 129 },
  { cat: 'ready-to-cook', name: 'Lucknowi Chicken Seekh Kebab (RTC)', shortDesc: 'Juicy minced chicken seekh infused with royal garam masala & mint.', basePrice500: 289, mrp500: 349, img: IMG.rtc2, flags: { rtc: true, offer: true }, rating: 4.8, reviews: 103 },
  { cat: 'ready-to-cook', name: 'Butter Garlic Herb Prawns (RTC)', shortDesc: 'Deveined white prawns tossed in roasted garlic, parsley & salted butter marinade.', basePrice500: 529, mrp500: 619, img: IMG.prawns1, flags: { rtc: true, trending: true }, rating: 4.9, reviews: 77 },
  { cat: 'ready-to-cook', name: 'Lemon Pepper Grilled Breast (RTC)', shortDesc: 'High-protein low-oil marinated chicken breast steaks for fitness meals.', basePrice500: 279, mrp500: 339, img: IMG.chicken2, flags: { rtc: true, recommended: true }, rating: 4.8, reviews: 88 },
  { cat: 'ready-to-cook', name: 'Achari Chicken Tikka (RTC)', shortDesc: 'Tangy pickling-spice marinated boneless chicken cubes ready in 12 minutes.', basePrice500: 279, mrp500: 339, img: IMG.rtc1, flags: { rtc: true, offer: true }, rating: 4.7, reviews: 64 },

  // ==================== READY-TO-FRY (8) ====================
  { cat: 'ready-to-fry', name: 'Crispy Chicken Popcorn (Ready-to-Fry)', shortDesc: 'Crunchy herb-crusted boneless chicken bites. Air-fry or deep-fry in 5 mins.', basePrice500: 249, mrp500: 299, img: IMG.fry1, flags: { bestSeller: true, rtc: true, offer: true }, rating: 4.8, reviews: 152 },
  { cat: 'ready-to-fry', name: 'Fiery Andhra Vanjaram Fish Fry (RTF)', shortDesc: 'Guntur-chilli & curry-leaf coated fish steaks ready for crisp tawa fry.', basePrice500: 599, mrp500: 699, img: IMG.fish1, flags: { rtc: true, trending: true }, rating: 4.9, reviews: 96 },
  { cat: 'ready-to-fry', name: 'Golden Prawn Tempura (Ready-to-Fry)', shortDesc: 'Tail-on prawns in light Japanese-style crisp panko crumb coating.', basePrice500: 499, mrp500: 589, img: IMG.fry1, flags: { rtc: true, newArrival: true }, rating: 4.8, reviews: 68 },
  { cat: 'ready-to-fry', name: 'Classic Crispy Chicken Nuggets', shortDesc: '100% real chicken breast nuggets with zero soy fillers. Kid-favourite snack.', basePrice500: 239, mrp500: 289, img: IMG.fry1, flags: { rtc: true, offer: true }, rating: 4.8, reviews: 134 },
  { cat: 'ready-to-fry', name: 'Spicy Andhra Chicken 65 Cut (RTF)', shortDesc: 'Pre-marinated fiery curry-leaf chicken 65 pieces ready to flash-fry.', basePrice500: 259, mrp500: 309, img: IMG.fry1, flags: { rtc: true, trending: true }, rating: 4.9, reviews: 118 },
  { cat: 'ready-to-fry', name: 'Crunchy Panko Chicken Fingers', shortDesc: 'Golden tender chicken strips coated in seasoned panko breadcrumbs.', basePrice500: 269, mrp500: 319, img: '/images/showcase-crispy-chicken-tenders.jpg', flags: { rtc: true }, rating: 4.8, reviews: 79 },
  { cat: 'ready-to-fry', name: 'Hyderabadi Apollo Fish Fry Pack', shortDesc: 'Boneless fish strips marinated in spicy garlic-curry-leaf Apollo masala.', basePrice500: 349, mrp500: 419, img: IMG.fry1, flags: { rtc: true, newArrival: true }, rating: 4.9, reviews: 85 },
  { cat: 'ready-to-fry', name: 'Royal Mutton Keema Cutlets (RTF)', shortDesc: 'Crumb-coated spiced goat keema patties ready to pan-fry in 6 minutes.', basePrice500: 449, mrp500: 529, img: IMG.fry1, flags: { rtc: true, recommended: true }, rating: 4.8, reviews: 61 },

  // ==================== COOKED FOOD (8) ====================
  { cat: 'cooked-food', name: 'Royal Hyderabadi Mutton Dum Biryani', shortDesc: 'Slow-cooked saffron basmati layered with tender goat meat, served with salan & raita.', basePrice500: 479, mrp500: 549, img: IMG.cooked1, flags: { featured: true, bestSeller: true, trending: true, recommended: true }, rating: 4.9, reviews: 231 },
  { cat: 'cooked-food', name: 'Authentic Hyderabadi Chicken Dum Biryani', shortDesc: 'Aromatic kachchi dum chicken biryani served piping hot in insulated pack.', basePrice500: 329, mrp500: 389, img: IMG.cooked2, flags: { bestSeller: true, offer: true, recommended: true }, rating: 4.9, reviews: 274 },
  { cat: 'cooked-food', name: 'Coastal Prawn Ghee Pulao (Cooked)', shortDesc: 'Fragrant seeraga samba rice cooked with juicy spiced coastal prawns & pure ghee.', basePrice500: 449, mrp500: 519, img: IMG.cooked1, flags: { newArrival: true, trending: true }, rating: 4.8, reviews: 94 },
  { cat: 'cooked-food', name: 'Telangana Natu Kodi Pulusu (Cooked)', shortDesc: 'Slow-simmered spicy country chicken gravy finished with freshly ground spices.', basePrice500: 399, mrp500: 469, img: IMG.cooked2, flags: { trending: true }, rating: 4.9, reviews: 112 },
  { cat: 'cooked-food', name: 'Andhra Gongura Mutton Curry (Cooked)', shortDesc: 'Tangy sorrel-leaf slow-cooked tender goat curry bursting with Guntur heat.', basePrice500: 499, mrp500: 579, img: IMG.cooked2, flags: { featured: true, newArrival: true }, rating: 4.9, reviews: 87 },
  { cat: 'cooked-food', name: 'Chettinad Pepper Chicken Dry (Cooked)', shortDesc: 'Crushed black pepper, shallots & curry-leaf roasted dry chicken starter.', basePrice500: 319, mrp500: 379, img: IMG.cooked1, flags: { offer: true }, rating: 4.8, reviews: 76 },
  { cat: 'cooked-food', name: 'Tawa Apollo Fish Starter (Cooked)', shortDesc: 'Crisp boneless fish tossed in tangy Hyderabadi garlic-green-chilli sauce.', basePrice500: 389, mrp500: 449, img: IMG.cooked1, flags: { recommended: true }, rating: 4.8, reviews: 69 },
  { cat: 'cooked-food', name: 'Nizami Mutton Haleem Bowl (Cooked)', shortDesc: 'Pounded wheat & slow-braised goat meat topped with pure ghee, birista & cashews.', basePrice500: 379, mrp500: 439, img: IMG.cooked2, flags: { bestSeller: true, newArrival: true }, rating: 4.9, reviews: 145 },

  // ==================== PICKLES (8) ====================
  { cat: 'pickles', name: 'Authentic Andhra Boneless Chicken Pickle', shortDesc: 'Fiery homemade-style boneless chicken pickle slow-cooked in cold-pressed groundnut oil.', basePrice500: 619, mrp500: 729, img: IMG.pickle1, flags: { featured: true, bestSeller: true, trending: true, recommended: true }, rating: 4.9, reviews: 268 },
  { cat: 'pickles', name: 'Traditional Bone-In Chicken Pickle', shortDesc: 'Classic village-style bone-in chicken achaar with Guntur chilli & garlic pods.', basePrice500: 549, mrp500: 649, img: IMG.pickle1, flags: { offer: true }, rating: 4.8, reviews: 118 },
  { cat: 'pickles', name: 'Gongura Boneless Chicken Pickle', shortDesc: 'Tangy red sorrel leaves blended with spiced boneless chicken in cold-pressed oil.', basePrice500: 649, mrp500: 759, img: IMG.pickle1, flags: { trending: true, newArrival: true }, rating: 4.9, reviews: 134 },
  { cat: 'pickles', name: 'Tender Boneless Mutton Pickle', shortDesc: 'Rich slow-roasted goat boneless chunks preserved in aromatic Andhra pickle masala.', basePrice500: 899, mrp500: 1049, img: '/images/showcase-hyderabadi-boneless-mutton-pickle.jpg', flags: { featured: true, bestSeller: true, recommended: true }, rating: 4.9, reviews: 179 },
  { cat: 'pickles', name: 'Gongura Mutton Pickle (Small Batch)', shortDesc: 'Signature tangy gongura paired with melt-in-mouth tender goat pieces.', basePrice500: 949, mrp500: 1099, img: '/images/showcase-hyderabadi-boneless-mutton-pickle.jpg', flags: { newArrival: true }, rating: 4.9, reviews: 92 },
  { cat: 'pickles', name: 'Coastal Spicy Prawn Pickle (Royyala)', shortDesc: 'Plump coastal prawns fried crisp and aged in fiery garlic-ginger Andhra masala.', basePrice500: 799, mrp500: 929, img: '/images/showcase-prawn-pickle.jpg', flags: { bestSeller: true, trending: true, offer: true }, rating: 4.9, reviews: 163 },
  { cat: 'pickles', name: 'Korameenu Boneless Fish Pickle', shortDesc: 'Firm Telangana murrel fish cubes slow-pickled with fenugreek & lemon.', basePrice500: 749, mrp500: 869, img: '/images/showcase-fish-pickle.jpg', flags: { newArrival: true }, rating: 4.8, reviews: 71 },
  { cat: 'pickles', name: 'Coastal Vanjaram Fish Pickle', shortDesc: 'Premium King Fish chunks infused with coastal spices & cold-pressed sesame oil.', basePrice500: 849, mrp500: 979, img: '/images/showcase-fish-pickle.jpg', flags: { recommended: true }, rating: 4.9, reviews: 84 },
];
