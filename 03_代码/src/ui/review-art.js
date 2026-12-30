const reviewFrames = (action,i) => BirdSequences.urls(action,i).map(path=>'../'+path);
const art = {
  "bg": [
    null,
    "review/选角活动廊.png"
  ],
  "hands": [
    [
      "review/A2左手·常态.png",
      "review/A2左手·笑眼C.png"
    ],
    [
      "a2/right.png",
      "a2/right-on.png"
    ]
  ]
};
art.idle = [0,1,2,3].map(i=>reviewFrames('idle',i));
art.birds = art.idle.map(seq=>seq[0]);
art.win = [0,1,2,3].map(i=>reviewFrames('success-up',i).at(-1));
