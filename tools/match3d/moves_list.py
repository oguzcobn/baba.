# ad, CMU kaydı, kare aralığı. Kaynak: mocap.cs.cmu.edu (ticari kullanım dâhil serbest, bkz. data/match3d/LISANS.md)
# döngüler: duruş (2 ayrı kişi), eller belde, 5 m/s koşu, 7 m/s depar, savunma kayması
loopclip('idle1', '77_02', 2, 900, 420, 700, 48); loopclip('idle2', '113_21', 200, 1360, 420, 760, 48); loopclip('hips', '111_28', 1640, 1906, 120, 240, 16)
loopclip('run5', '78_12', 2, 97, 60, 84); loopclip('sprint', '143_01', 2, 100, 60, 90); loopclip('jockey', '78_29', 60, 126, 56, 61, 32, 1.6, False)
# gerçek futbolcuların top vuruşları (4 ayrı vuruş)
shot('kick2', '10_02', 285, 349, 440); shot('kick3', '10_03', 70, 135, 225); shot('kick6', '10_06', 345, 411, 505); shot('kick11', '11_01', 338, 403, 505)
# kaleci: elle uzun atış; fren; gol sevinci (zıplayıp kol kaldırma) ve yumruk sıkarak sevinç
shot('throw', '33_01', 470, 556, 680); shot('stop', '127_05', 20, 95, 300); shot('joy1', '33_02', 2, 50, 700, 4); shot('joy2', '79_69', 90, 130, 720, 4)
