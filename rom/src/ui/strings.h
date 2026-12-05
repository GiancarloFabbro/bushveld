// Game text, from js/core.js and js/ui.js (ASCII only: the ROM font has a few extras via CH_*).
#ifndef UI_STRINGS_H
#define UI_STRINGS_H

ARR( int*, animal_name, 5 ) = { "Lion", "Elephant", "Rhino", "Leopard", "Buffalo" };
ARR( int*, animal_lower, 5 ) = { "lion", "elephant", "rhino", "leopard", "buffalo" };
ARR( int*, animal_plural, 5 ) = { "Lions", "Elephants", "Rhinos", "Leopards", "Buffalo" };
ARR( int*, animal_fact, 5 ) =
{
    "A lion's roar can be heard up to 8 km away across the savanna.",
    "Elephant herds are led by the oldest female - the matriarch - who remembers water sources for decades.",
    "South Africa protects roughly 80% of the world's remaining rhinos.",
    "Leopards haul prey twice their own weight up into trees to keep it from lions and hyenas.",
    "Cape buffalo herds can number over 1,000 and will band together to drive off lions."
};
ARR( int, animal_rgb, 15 ) = { 185, 86, 26,  135, 148, 163,  125, 107, 93,  231, 197, 90,  107, 68, 48 };

ARR( int*, hab_name, 5 ) = { "Savanna", "Fynbos", "Karoo", "Forest", "Wetland" };
ARR( int*, hab_fact, 5 ) =
{
    "The Lowveld savanna of Kruger covers nearly 2 million hectares of grass and acacia woodland.",
    "Fynbos is the richest plant kingdom on Earth for its size - over 9,000 species, 70% found nowhere else.",
    "The Karoo's name comes from a Khoekhoe word meaning \"land of thirst\".",
    "Afromontane forests like Knysna hold yellowwood trees that can live for over 800 years.",
    "iSimangaliso Wetland Park was South Africa's first World Heritage Site, home to hippos, crocs and flamingos."
};
ARR( int, hab_rgb, 15 ) = { 217, 173, 69,  163, 171, 120,  201, 119, 74,  61, 122, 70,  62, 143, 179 };

// wildlife cards: index animal * 3 + variant
ARR( int*, card_name, 15 ) =
{
    "Pride", "Coalition", "Pride Lands",
    "Migration Trail", "Matriarch Herd", "Waterhole Gathering",
    "Sanctuary", "Grazing Range", "Oxpecker Friends",
    "Ambush", "Vantage Point", "Forest Shadow",
    "Thundering Herd", "Grazing Grounds", "Mud Wallow"
};
ARR( int*, card_short, 15 ) =
{
    "Groups score by size", "Groups of exactly 2 or 3", "Prey around the pride",
    "Groups in a straight line", "Only your largest herd", "Near wetland, near family",
    "Rhinos with no rhino neighbour", "Habitat variety around lone rhinos", "Lone rhinos beside buffalo",
    "Different prey next to it", "Lone leopard, variety within 2", "Leopards love the trees",
    "Buffalo love company", "Herds across many habitats", "Herds that reach water"
};
ARR( int*, card_text, 15 ) =
{
    "Each group of adjacent lions scores by its size: 1 = 2, 2 = 5, 3 = 8, 4 = 12, 5+ = 16.",
    "Each group of exactly 2 lions scores 6 and exactly 3 lions scores 11. Other group sizes score nothing.",
    "Each group of 2 or more lions scores 3 per different other species next to the group. Lone lions score nothing.",
    "Each group of elephants scores only if all of them stand in one straight line: 1 = 2, 2 = 5, 3 = 9, 4 = 14, 5+ = 20.",
    "Only your single largest group of elephants scores, by its size: 1 = 2, 2 = 5, 3 = 9, 4 = 14, 5 = 19, 6+ = 24.",
    "Each elephant scores 1 if its tile or a tile next to it has Wetland, +1 for each elephant next to it (up to 3).",
    "Count your rhinos that have no other rhino next to them: 1 = 2, 2 = 4, 3 = 7, 4 = 10, 5 = 14, 6+ = 18.",
    "Each rhino with no rhino next to it scores 1 per different habitat on its own tile and the 6 tiles around it (max 4).",
    "Each rhino with no rhino next to it scores 2 for each buffalo next to it (up to 2 buffalo), plus 1.",
    "Each leopard with no leopard next to it scores for the number of different other animals next to it: 1, 2, 4, 6.",
    "Each leopard with no other leopard within 2 spaces scores for the different other animals within 2 spaces: 1, 2, 4, 6.",
    "Each leopard with no leopard next to it scores 2 if its tile has Forest, +1 per different species next to it.",
    "Each buffalo scores by how many other buffalo are next to it: 1 = 2, 2 = 3, 3 = 4, 4+ = 5.",
    "Each group of 2 or more buffalo scores 3 per different habitat found on the tiles it stands on.",
    "Each group of buffalo scores 3 per buffalo if any of its tiles has Wetland, otherwise 1 per buffalo."
};

ARR( int*, sight_name, 11 ) =
{
    "Big Five Sighting", "Rhino Refuge", "Predator & Prey", "Waterhole Crowd", "Conservancy", "Great Herds",
    "River of Life", "Fynbos in Bloom", "Golden Plains", "Karoo Crossing", "Ancient Forest"
};
ARR( int*, sight_text, 11 ) =
{
    "All five species on one tile and the six tiles around it.",
    "3 rhinos, each standing on a Reserve tile.",
    "3 buffalo, each next to a lion or a leopard.",
    "A Wetland tile whose six neighbouring tiles all hold animals.",
    "Animals on 5 Reserve tiles.",
    "A group of 3+ elephants and a group of 3+ buffalo.",
    "A Wetland corridor of 7 or more tiles.",
    "A Fynbos corridor of 7 or more tiles.",
    "A Savanna corridor of 7 or more tiles.",
    "A Karoo corridor of 7 or more tiles.",
    "A Forest corridor of 7 or more tiles."
};

// seasons, by habitat
ARR( int*, season_name, 5 ) = { "Autumn Migration", "Spring Bloom", "Dry Winter", "Mist Season", "Summer Rains" };
ARR( int*, season_blurb, 5 ) =
{
    "Herds move across the golden grass.",
    "Proteas and daisies carpet the Cape.",
    "Water is scarce; the hardy Karoo comes into its own.",
    "Sea mists drift into the Afromontane forests.",
    "Storms roll in, pans fill and the wetlands teem."
};
// SEASON_ICON_OF in js/ui.js: wetland 0, savanna 1, karoo 2, fynbos 3, forest 4
ARR( int, season_icon, 5 ) = { 1, 3, 2, 4, 0 };

ARR( int, rank_min, 6 ) = { 0, 90, 106, 120, 133, 146 };
ARR( int*, rank_title, 6 ) = { "Day Tripper", "Game Spotter", "Field Guide", "Tracker", "Head Ranger", "Legend of the Veld" };
ARR( int*, rank_blurb, 6 ) =
{
    "You saw some impala. Lovely.",
    "A sharp eye - the bush is opening up to you.",
    "Guests would happily follow you on a walking safari.",
    "You read spoor like a book.",
    "The reserve thrives under your care.",
    "Stories of your reserve will be told around the boma fire."
};

ARR( int*, res_a, 15 ) = { "Marula", "Leadwood", "Tamboti", "Baobab", "Fever Tree", "Kiepersol", "Umhlaba", "Sabie", "Kudu", "Klipspringer", "Ndlovu", "Ingwe", "Ubuntu", "Thorn", "Sunbird" };
ARR( int*, res_b, 10 ) = { "Creek", "Ridge", "Pan", "Kloof", "Drift", "Vlei", "Koppie", "Hollow", "Plains", "Springs" };
ARR( int*, bot_names, 10 ) = { "Thandi", "Sipho", "Anika", "Pieter", "Lerato", "Kagiso", "Zanele", "Johan", "Naledi", "Ruan" };
ARR( int*, level_name, 3 ) = { "Easy", "Normal", "Hard" };

// PLAYER_COLORS in js/engine.js
ARR( int, player_rgb, 12 ) = { 232, 100, 44,  47, 158, 143,  123, 92, 214,  209, 64, 91 };

#endif
