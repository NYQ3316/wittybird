window.TeamPodiumAssets={
  "assets": {
    "bg": "../assets/ui/page-11/rank398/湖畔领奖净景.png",
    "normal": "../assets/ui/page-11/rank398/操作键·常态.png",
    "focus": "../assets/ui/page-11/rank398/操作键·聚焦.png",
    "shade": "../assets/ui/page-11/rank398/台底投影.png",
    "spark": "../assets/ui/page-11/rank398/冠军闪星.png",
    "title0": "../assets/team/30/领奖台与标题/红胜/title0.png",
    "plate00": "../assets/team/30/领奖台与标题/红胜/plate00.png",
    "plate01": "../assets/team/30/领奖台与标题/红胜/plate01.png",
    "title1": "../assets/team/30/领奖台与标题/蓝胜/title1.png",
    "plate10": "../assets/team/30/领奖台与标题/蓝胜/plate10.png",
    "plate11": "../assets/team/30/领奖台与标题/蓝胜/plate11.png",
    "title2": "../assets/team/30/领奖台与标题/平局/title2.png",
    "plate20": "../assets/team/30/领奖台与标题/蓝胜/plate10.png",
    "plate21": "../assets/team/30/领奖台与标题/红胜/plate01.png",
    "tw1": "../assets/shared/ui/question/page07-streak-v51/labels/连胜闪星·1.png",
    "tw2": "../assets/shared/ui/question/page07-streak-v51/labels/连胜闪星·2.png",
    "tw3": "../assets/shared/ui/question/page07-streak-v51/labels/连胜闪星·3.png"
  },
  "blue": "../assets/team/30/双举翼/等待蓝.png",
  "green": "../assets/team/30/双举翼/填充绿.png"
};
window.TeamPodiumAssets.frames={};
for(const action of ['idle','entrance','applause']){
  for(let i=0;i<4;i++){
    window.TeamPodiumAssets.frames[action+i]=BirdSequences.urls(action,i).map(url=>['../'+url,0,0]);
  }
}
