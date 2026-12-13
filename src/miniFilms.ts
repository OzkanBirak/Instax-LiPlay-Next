// Verified against user-supplied Fujifilm US PDF, 2026-12-13, pages 1-3.
// Individual crops measured against the embedded 600 x 400 package images.
// Official image URLs recovered from the live catalogue.
export const FILM_SOURCE = "https://www.fujifilm.com/us/en/consumer/instax/film";
export type FilmCrop={x:number;y:number;w:number;h:number};
export type MiniFilm = { id:string; name:string; format:'mini'; description:string; exposures:number; group:'Film designs'|'Multi-packs'; accent:string; boxUrl:string; detailUrl:string; searchTerm:string; packageCrop:FilmCrop; exampleCrop:FilmCrop; cataloguePage:1|2|3 };
export const MINI_FILMS: MiniFilm[] = [
  {
    "id": "pastel-galaxy",
    "name": "Pastel Galaxy",
    "format": "mini",
    "description": "Pastel purple, blue and green borders with stars and clouds.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E5DDF9",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2026-03/84998b2a55cdff90c915af3a0eb1287c/INSTAX-Film_PastelGalaxy2026-600X400_PKGBanner_72.png?itok=BPURpOnS",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/pastel-galaxy",
    "searchTerm": "Fujifilm instax mini Pastel Galaxy instant film",
    "packageCrop": {
      "x": 195,
      "y": 19,
      "w": 208,
      "h": 363
    },
    "exampleCrop": {
      "x": 210,
      "y": 100,
      "w": 185,
      "h": 197
    },
    "cataloguePage": 1
  },
  {
    "id": "soft-glitter",
    "name": "Soft Glitter",
    "format": "mini",
    "description": "Muted ombre borders with a glitter-inspired pattern.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#F1E2D9",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2025-10/7e82412b6519852d5121cbf4c6668629/INSTAX-Film_SoftGlitter2025-600X400_PKGBanner_72.png?itok=7stPhM4O",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/soft-glitter",
    "searchTerm": "Fujifilm instax mini Soft Glitter instant film",
    "packageCrop": {
      "x": 195,
      "y": 22,
      "w": 207,
      "h": 362
    },
    "exampleCrop": {
      "x": 207,
      "y": 100,
      "w": 190,
      "h": 198
    },
    "cataloguePage": 1
  },
  {
    "id": "sprinkles",
    "name": "Sprinkles",
    "format": "mini",
    "description": "Colorful sprinkle-patterned borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#FCECD0",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2024-08/a992709ada57621dbc7b7648fe5fdfb7/pic_common_instaxmini_films_41.png?itok=fMjYvxNm",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/sprinkles",
    "searchTerm": "Fujifilm instax mini Sprinkles instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 207,
      "y": 100,
      "w": 206,
      "h": 216
    },
    "cataloguePage": 1
  },
  {
    "id": "soft-lavender",
    "name": "Soft Lavender",
    "format": "mini",
    "description": "Soft lavender borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E3DFF7",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-09/2eb7f2866062bc72d9cb86bf8b829ab5/pic_common_instaxmini_films_37.jpg?itok=V65ifE_g",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/soft-lavender",
    "searchTerm": "Fujifilm instax mini Soft Lavender instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 200,
      "y": 73,
      "w": 212,
      "h": 247
    },
    "cataloguePage": 1
  },
  {
    "id": "mini",
    "name": "White 2-Pack",
    "format": "mini",
    "description": "Classic white borders in a two-cartridge pack.",
    "exposures": 20,
    "group": "Film designs",
    "accent": "#F1F1ED",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/172218225d6bcbe1da0a06638cb42bfb/stax_mini_film_2pk_new.png?itok=-AGxRMip",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini",
    "searchTerm": "Fujifilm instax mini White 2-Pack instant film",
    "packageCrop": {
      "x": 182,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 196,
      "y": 75,
      "w": 214,
      "h": 237
    },
    "cataloguePage": 1
  },
  {
    "id": "heart",
    "name": "Heart",
    "format": "mini",
    "description": "Heart-themed illustrated borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#FFE4E6",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-01/054f72042b1b59f923973ef7845337f6/pic_common_instaxmini_films_23.png?itok=yaurCOF5",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/heart",
    "searchTerm": "Fujifilm instax mini Heart instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 201,
      "y": 82,
      "w": 211,
      "h": 228
    },
    "cataloguePage": 1
  },
  {
    "id": "spray-art",
    "name": "Spray Art",
    "format": "mini",
    "description": "Multicolored spray-art-inspired borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E1EDF7",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-06/08943b958bf7b927cea5c58e7a79329c/instax_mini_film-page_spray-art_thumbnail.png?itok=_wRvmy15",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/spray-art",
    "searchTerm": "Fujifilm instax mini Spray Art instant film",
    "packageCrop": {
      "x": 185,
      "y": 0,
      "w": 235,
      "h": 400
    },
    "exampleCrop": {
      "x": 192,
      "y": 75,
      "w": 223,
      "h": 237
    },
    "cataloguePage": 1
  },
  {
    "id": "monochrome",
    "name": "Monochrome",
    "format": "mini",
    "description": "Black-and-white image film, not a digital filter.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#DFDFDF",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/2d1d16fb1445da067ba810f3bc2dbc93/instax-film-mini-monochrome_new.png?itok=j00pe9u5",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/monochrome",
    "searchTerm": "Fujifilm instax mini Monochrome instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 238,
      "h": 400
    },
    "exampleCrop": {
      "x": 300,
      "y": 238,
      "w": 103,
      "h": 157
    },
    "cataloguePage": 1
  },
  {
    "id": "confetti",
    "name": "Confetti",
    "format": "mini",
    "description": "Colorful confetti-patterned borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#FDE5EA",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/e19a51d2ac0b8faf6ab1a3ba1e8dab04/pic_common_instaxmini_films_confetti.png?itok=Oh56cdTh",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/confetti#",
    "searchTerm": "Fujifilm instax mini Confetti instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 238,
      "h": 400
    },
    "exampleCrop": {
      "x": 187,
      "y": 93,
      "w": 227,
      "h": 233
    },
    "cataloguePage": 2
  },
  {
    "id": "rainbow",
    "name": "Rainbow",
    "format": "mini",
    "description": "A range of colorful borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E7E9F9",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/8d2b9e9d9706bef5c5eceb8c547f125a/pic_common_instaxmini_films_rainbow.png?itok=vy2uq5_S",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/rainbow",
    "searchTerm": "Fujifilm instax mini Rainbow instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 238,
      "h": 400
    },
    "exampleCrop": {
      "x": 190,
      "y": 136,
      "w": 224,
      "h": 212
    },
    "cataloguePage": 2
  },
  {
    "id": "black",
    "name": "Black",
    "format": "mini",
    "description": "Solid black borders for color photographs.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E0E0E0",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2019-10/13df19af149525b5895587383f8a69d1/pic_common_instaxmini_films_13.jpg?itok=RxvIRdlx",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/black",
    "searchTerm": "Fujifilm instax mini Black instant film",
    "packageCrop": {
      "x": 182,
      "y": 0,
      "w": 238,
      "h": 400
    },
    "exampleCrop": {
      "x": 204,
      "y": 72,
      "w": 211,
      "h": 256
    },
    "cataloguePage": 2
  },
  {
    "id": "sky-blue-film",
    "name": "Sky Blue",
    "format": "mini",
    "description": "Sky-blue borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#D6F0F2",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2019-10/c90dc7adf6ec82a0bee7c185e5fb1543/pic_common_instaxmini_films_14.jpg?itok=3HvyedOy",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/sky-blue-film",
    "searchTerm": "Fujifilm instax mini Sky Blue instant film",
    "packageCrop": {
      "x": 182,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 202,
      "y": 75,
      "w": 212,
      "h": 251
    },
    "cataloguePage": 2
  },
  {
    "id": "mini-pink-lemonade",
    "name": "Pink Lemonade",
    "format": "mini",
    "description": "Pink borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#FBE0E8",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/4540f99c16f36ac1e0ca0907eaa441a2/pic_common_instaxmini_films_new.png?itok=fACLk5hz",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-pink-lemonade",
    "searchTerm": "Fujifilm instax mini Pink Lemonade instant film",
    "packageCrop": {
      "x": 176,
      "y": 0,
      "w": 239,
      "h": 400
    },
    "exampleCrop": {
      "x": 190,
      "y": 74,
      "w": 220,
      "h": 246
    },
    "cataloguePage": 2
  },
  {
    "id": "blue-marble",
    "name": "Blue Marble",
    "format": "mini",
    "description": "Blue marble-patterned borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#DAEAED",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2020-11/b424e8b6a3cf1c52c6779ff0b379a108/pic_common_instaxmini_films_41.jpg?itok=Ps2HUi9k",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/blue-marble",
    "searchTerm": "Fujifilm instax mini Blue Marble instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 238,
      "h": 400
    },
    "exampleCrop": {
      "x": 198,
      "y": 78,
      "w": 216,
      "h": 247
    },
    "cataloguePage": 2
  },
  {
    "id": "mini-mermaid-tail",
    "name": "Mermaid Tail",
    "format": "mini",
    "description": "Mermaid-inspired pastel borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E3F3E8",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-05/ac3bea3b20296101a73b766cec8f463f/pic_common_instaxmini_films_mermaid.png?itok=j35JmiCD",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-mermaid-tail",
    "searchTerm": "Fujifilm instax mini Mermaid Tail instant film",
    "packageCrop": {
      "x": 181,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 190,
      "y": 75,
      "w": 224,
      "h": 249
    },
    "cataloguePage": 2
  },
  {
    "id": "macaron",
    "name": "Macaron",
    "format": "mini",
    "description": "Pastel-colored borders in a macaron-inspired palette.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#F9E6F1",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2020-11/bc7ca1fafe4998c19b1c50375080ba4d/pic_common_instaxmini_films_18.jpg?itok=2156b9_w",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/macaron",
    "searchTerm": "Fujifilm instax mini Macaron instant film",
    "packageCrop": {
      "x": 182,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 190,
      "y": 70,
      "w": 224,
      "h": 252
    },
    "cataloguePage": 2
  },
  {
    "id": "contact-sheet",
    "name": "Contact Sheet",
    "format": "mini",
    "description": "Film-strip-style borders inspired by photographic contact sheets.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E8E4D9",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2021-04/fe6bac988c558dfe411309a77fb2b56a/pic_common_instaxmini_films_33.jpg?itok=X7QSaiND",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/contact-sheet",
    "searchTerm": "Fujifilm instax mini Contact Sheet instant film",
    "packageCrop": {
      "x": 182,
      "y": 0,
      "w": 237,
      "h": 400
    },
    "exampleCrop": {
      "x": 190,
      "y": 70,
      "w": 224,
      "h": 252
    },
    "cataloguePage": 2
  },
  {
    "id": "stone-gray",
    "name": "Stone Gray",
    "format": "mini",
    "description": "Stone-gray textured borders.",
    "exposures": 10,
    "group": "Film designs",
    "accent": "#E3E4E6",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2022-01/d656fda1070ea4cd3343399a96ae0795/stone-gray-film-box.png?itok=zTr9i1E1",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/stone-gray",
    "searchTerm": "Fujifilm instax mini Stone Gray instant film",
    "packageCrop": {
      "x": 184,
      "y": 0,
      "w": 234,
      "h": 400
    },
    "exampleCrop": {
      "x": 201,
      "y": 76,
      "w": 212,
      "h": 239
    },
    "cataloguePage": 2
  },
  {
    "id": "mini-film-variety-multi-pack-20-count",
    "name": "instax™ mini Instant Film Variety 20 count",
    "format": "mini",
    "description": "Assorted Mini film, 20 exposures.",
    "exposures": 20,
    "group": "Multi-packs",
    "accent": "#E6DEF6",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-06/b988119a830144fccb469d52ac2f2299/MFilm_FVP20CT__600X400Banners_72DPI.png?itok=ZFtU9mI0",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-film-variety-multi-pack-20-count/",
    "searchTerm": "Fujifilm instax mini Variety 20 count instant film",
    "packageCrop": {
      "x": 202,
      "y": 24,
      "w": 197,
      "h": 355
    },
    "exampleCrop": {
      "x": 205,
      "y": 151,
      "w": 190,
      "h": 111
    },
    "cataloguePage": 2
  },
  {
    "id": "mini-film-variety-multi-pack-40-count",
    "name": "instax™ mini Instant Film Variety 40 count",
    "format": "mini",
    "description": "Assorted Mini film, 40 exposures.",
    "exposures": 40,
    "group": "Multi-packs",
    "accent": "#D9EAF2",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-06/da7111c28e39ee4c1483dc8428b6f782/MFilm_FVP40CT_600X400Banners_72DPI.png?itok=ZFEsenJj",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-film-variety-multi-pack-40-count/",
    "searchTerm": "Fujifilm instax mini Variety 40 count instant film",
    "packageCrop": {
      "x": 166,
      "y": 26,
      "w": 278,
      "h": 357
    },
    "exampleCrop": {
      "x": 179,
      "y": 157,
      "w": 252,
      "h": 116
    },
    "cataloguePage": 2
  },
  {
    "id": "mini-film-variety-multi-pack-60-count",
    "name": "instax™ mini Instant Film Variety 60 count",
    "format": "mini",
    "description": "Assorted Mini film, 60 exposures.",
    "exposures": 60,
    "group": "Multi-packs",
    "accent": "#F2DDF2",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-06/2a767d25e5907e2c8cb7930913544a03/MFilm_FVP60CT_600X400Banners_72DPI.png?itok=BZDIRJJ_",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-film-variety-multi-pack-60-count",
    "searchTerm": "Fujifilm instax mini Variety 60 count instant film",
    "packageCrop": {
      "x": 99,
      "y": 25,
      "w": 405,
      "h": 355
    },
    "exampleCrop": {
      "x": 110,
      "y": 150,
      "w": 382,
      "h": 131
    },
    "cataloguePage": 3
  },
  {
    "id": "mini-film-multi-pack-60-count",
    "name": "instax™ mini Instant Film Multi-Pack 60 count",
    "format": "mini",
    "description": "Mini film multi-pack with 60 exposures.",
    "exposures": 60,
    "group": "Multi-packs",
    "accent": "#DDE7F5",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-06/eba4c796d990af97bd7978ad17eace7f/MFilm_FVP60CT2_600X400Banners_72DPI.png?itok=rjWNObd_",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-film-multi-pack-60-count",
    "searchTerm": "Fujifilm instax mini Multi-Pack 60 count instant film",
    "packageCrop": {
      "x": 125,
      "y": 25,
      "w": 350,
      "h": 357
    },
    "exampleCrop": {
      "x": 139,
      "y": 136,
      "w": 321,
      "h": 151
    },
    "cataloguePage": 3
  },
  {
    "id": "mini-film-multi-pack-100-count",
    "name": "instax™ mini Instant Film Super Multi-Pack 100 count",
    "format": "mini",
    "description": "Mini film super multi-pack with 100 exposures.",
    "exposures": 100,
    "group": "Multi-packs",
    "accent": "#FBE0DC",
    "boxUrl": "https://asset.fujifilm.com/www/us/files/styles/600x400/public/2023-06/f473f5b0390daa62cc78fff94a83173b/MFilm_FVP100CT_600X400Banners_72DPI.png?itok=Umjt3YXl",
    "detailUrl": "https://www.fujifilm.com/us/en/consumer/instax/film/mini-film-multi-pack-100-count",
    "searchTerm": "Fujifilm instax mini Super Multi-Pack 100 count instant film",
    "packageCrop": {
      "x": 73,
      "y": 37,
      "w": 459,
      "h": 330
    },
    "exampleCrop": {
      "x": 88,
      "y": 132,
      "w": 430,
      "h": 155
    },
    "cataloguePage": 3
  }
];
export function amazonFilmSearch(film: MiniFilm): string { return 'https://www.amazon.com/s?k='+encodeURIComponent(film.searchTerm); }
