export const designs: Record<string, { name: string; accent: string; tint: string; ink: string }> = {
  haeun: {
    name: '하은', accent: '#d7b7ff', tint: '#38234f',
    ink: 'M6 33Q36 -9 36 7Q36 19 11 63M63 5C45 31 28 79 51 54M7 48Q45 24 72 31M72 40C69 27 49 54 57 54Q63 54 73 39Q63 61 81 46C103 22 71 37 78 50Q82 58 102 38Q89 64 113 38Q103 60 127 36L119 51C149 19 123 64 160 39M28 66Q105 56 171 57',
  },
  mincheol: {
    name: '민철', accent: '#a6d5ff', tint: '#142f52',
    ink: 'M2 54Q39 -12 34 15L21 51Q58 -9 52 11Q19 81 57 40Q46 60 67 39L60 51Q82 26 74 44Q68 57 97 36C99 32 75 60 100 49C134 2 121 3 101 51Q120 27 115 44C109 63 143 30 126 38Q114 63 145 40C146 29 128 59 144 48Q150 45 148 41C159 54 186 -4 173 16C151 52 146 67 185 39M60 29L61 27M26 66L176 57',
  },
  junseo: {
    name: '준서', accent: '#a3ebd0', tint: '#103a38',
    ink: 'M9 26Q81 -4 69 12M54 13C45 40 16 83 6 61Q1 44 52 41Q40 62 67 37Q51 64 82 36L74 52Q101 24 92 44Q85 60 119 32C114 28 100 36 112 45Q120 53 101 51Q105 46 137 39C149 28 121 35 123 48Q127 57 153 36C145 31 133 57 148 49Q158 42 154 37Q162 48 176 36M37 63L170 54',
  },
  soyul: {
    name: '소율', accent: '#ffb499', tint: '#502636',
    ink: 'M59 17C76 -18 -32 38 25 37C111 33 -2 84 5 54Q15 41 70 37C64 31 42 61 65 47Q73 39 68 36Q74 47 85 34Q68 65 97 32C81 67 65 82 64 67Q60 56 115 35Q98 64 129 35C110 70 180 -8 158 12Q119 73 180 33M104 61L175 51',
  },
};

export const scenePortraits: Record<string, string> = {
  haeun: '/characters/scenes/haeun-snow-village.webp',
  junseo: '/characters/scenes/junseo-winter-station.webp',
  soyul: '/characters/scenes/soyul-cherry-bookshop.webp',
};
