(function (root) {
    'use strict';
    // Keep prior materials unchanged so saved sessions can resume and be analysed separately.
    const previousProtocol = 'day1-learning-12-v2';
    const protocol = 'day1-daily-12-v3';
    const materialVersion = 'daily-20261125';
    const previousWords = [
        ['address','A','writing','宛先','あてさき','收件人或寄送目的地','recipient or delivery address','手紙を送る相手や場所。','封筒に宛先を書く。',
            ['邮票的价格','写信的日期','写字使用的工具'],['the price of a stamp','the date a letter was written','a tool used for writing']],
        ['post','A','writing','投函','とうかん','把信投入邮筒寄出','putting a letter into a postbox','手紙をポストに入れて出すこと。','手紙をポストに投函する。',
            ['打开收到的信','填写收件地址','购买信纸'],['opening a received letter','writing a delivery address','buying writing paper']],
        ['shade','A','discovery','木陰','こかげ','树下阳光照不到的阴凉处','shade under a tree','木が日光をさえぎってできる、涼しい場所。','木陰でひと休みする。',
            ['阳光穿过树叶形成的光影','沿道路排列的树木','花草生长的花坛'],['sunlight filtering through leaves','a row of trees along a road','a bed where flowers grow']],
        ['flowerbed','A','discovery','花壇','かだん','种植花卉的一块地','a bed of soil planted with flowers','花を植えるために作った場所。','公園の花壇に花が咲いている。',
            ['一束切下来的花','尚未开放的花苞','落在地上的花瓣'],['a bunch of cut flowers','a flower bud that has not opened','petals lying on the ground']],
        ['sugarfree','A','drinks','無糖','むとう','无糖，糖分几乎为零','sugar-free, containing almost no sugar','糖分がほとんど含まれていないこと。','無糖のお茶を選ぶ。',
            ['没有添加牛奶','不含咖啡因','没有冷藏'],['without added milk','without caffeine','not refrigerated']],
        ['ticketgate','A','destination','改札口','かいさつぐち','检查车票或刷交通卡的出入口','the gate where tickets or travel cards are checked','駅で切符やICカードを確認する出入口。','改札口でICカードを使う。',
            ['购买车票的机器','等待电车的站台','存放行李的柜子'],['a machine for buying tickets','a platform for waiting for trains','a locker for storing luggage']],
        ['sender','B','writing','差出人','さしだしにん','寄出信件的人','the person who sends a letter','手紙を出した人。','封筒に差出人の名前を書く。',
            ['收到信件的人','出售邮票的人','把信送到家的人'],['the person who receives a letter','the person who sells stamps','the person who delivers mail']],
        ['stationery','B','writing','便箋','びんせん','用来写信的纸','paper used for writing a letter','手紙を書くための紙。','便箋に友だちへの手紙を書く。',
            ['把信装进去的纸袋','贴在信上的邮票','记录地址的小册子'],['a paper envelope that holds a letter','a stamp attached to a letter','a book for recording addresses']],
        ['sunlight','B','discovery','木漏れ日','こもれび','从树叶缝隙透下来的阳光','sunlight filtering through gaps in leaves','木の葉の間から差し込む日光。','木漏れ日の下で手紙を読む。',
            ['被树木遮住的阴凉处','落叶堆积形成的小路','被雨打湿的树枝'],['shade sheltered by a tree','a path covered with fallen leaves','branches wet from the rain']],
        ['treelined','B','discovery','並木','なみき','沿道路等排列种植的树木','trees planted in a row along a road','道などに沿って、列になって植えられた木。','並木のある道を歩く。',
            ['森林中最高的一棵树','道路旁的一排花盆','树枝交叉形成的形状'],['the tallest tree in a forest','a row of flowerpots beside a road','a shape made by crossing branches']],
        ['roomtemp','B','drinks','常温','じょうおん','没有特别加热或冷却的温度','normal room temperature','特に温めたり冷やしたりしていない温度。','常温のお茶を買う。',
            ['刚煮沸时的温度','刚从冰箱取出时的低温','全年完全不变的温度'],['the temperature just after boiling','the low temperature inside a fridge','a temperature unchanged throughout the year']],
        ['transfer','B','destination','乗り換え','のりかえ','从一辆交通工具换乘另一辆','changing from one train or vehicle to another','別の電車や乗りものに乗り直すこと。','次の駅で電車を乗り換える。',
            ['列车通过车站不停靠','更换已购买车票的日期','乘坐当天的最后一班车'],['a train passing a station without stopping','changing the date on a purchased ticket','taking the last train of the day']]
    ].map(([id,set,group,word,kana,zh,en,ja,example,wrongZh,wrongEn]) => ({
        id,set,group,word,kana,meaning:{ja,zh,en},example,
        choices:{zh:[zh,...wrongZh],en:[en,...wrongEn]}
    }));
    const words = [
        ['envelope','A','writing','封筒','ふうとう','装信件的纸袋','an envelope for a letter','手紙などを入れる紙の袋。','手紙を封筒に入れる。',
            ['贴在信上的邮票','记录地址的本子','写字时使用的笔'],['a postage stamp','an address book','a pen used for writing']],
        ['stamp','A','writing','切手','きって','贴在信件上表示已付邮费的小纸片','a postage stamp','手紙を送るときに貼る小さな紙。','封筒に切手を貼る。',
            ['装信件的纸袋','车站的车票','写信的日期'],['an envelope','a train ticket','the date a letter was written']],
        ['petal','A','discovery','花びら','はなびら','花朵的一片花瓣','a petal of a flower','花を作っている、色のついた一枚一枚の部分。','花びらの色を見る。',
            ['植物的根','树木的枝条','一束扎在一起的花'],['a plant root','a tree branch','a bunch of flowers']],
        ['daily_leaf','A','discovery','葉っぱ','はっぱ','植物的叶子','a leaf of a plant','木や草についている葉。','緑の葉っぱを見つける。',
            ['植物的根','一片花瓣','花盆里的泥土'],['a plant root','a flower petal','soil in a flowerpot']],
        ['cold','A','drinks','冷たい','つめたい','温度低，摸起来或喝起来凉','cold to touch or drink','触ったり飲んだりしたとき、温度が低く感じられる。','冷たいお茶を飲む。',
            ['味道甜','颜色深','分量多'],['sweet in taste','dark in colour','large in quantity']],
        ['exit','A','destination','出口','でぐち','从里面走到外面的地方','an exit leading outside','中から外へ出るところ。','駅の出口で友だちを待つ。',
            ['进入里面的地方','购买车票的机器','等待电车的站台'],['an entrance leading inside','a ticket machine','a train platform']],
        ['postcard','B','writing','はがき','はがき','可以直接写地址和内容寄出的明信片','a postcard','宛先と伝えたいことを書いて、そのまま送れる厚い紙。','友だちにはがきを送る。',
            ['装信件的纸袋','贴在信上的邮票','乘坐电车用的车票'],['an envelope','a postage stamp','a train ticket']],
        ['home_address','B','writing','住所','じゅうしょ','居住地点的地址','the address where someone lives','住んでいる場所を表したもの。','封筒に友だちの住所を書く。',
            ['寄信的日期','邮票的价格','收到信的时间'],['the date of posting','the price of a stamp','the time a letter arrived']],
        ['branch','B','discovery','枝','えだ','从树干长出的枝条','a branch growing from a tree trunk','木の幹から分かれて伸びた部分。','木の枝に葉っぱがある。',
            ['植物的根','一片花瓣','花盆里的泥土'],['a plant root','a flower petal','soil in a flowerpot']],
        ['bouquet','B','discovery','花束','はなたば','扎成一束的花','a bunch of flowers tied together','何本かの花をまとめたもの。','友だちに花束を渡す。',
            ['一片花瓣','一棵树的树干','植物的根'],['a single petal','a tree trunk','a plant root']],
        ['warm','B','drinks','温かい','あたたかい','温度适中，感觉暖和','pleasantly warm','冷たくなく、ほどよい熱がある。','温かいコーヒーを飲む。',
            ['味道苦','颜色浅','分量少'],['bitter in taste','light in colour','small in quantity']],
        ['entrance','B','destination','入口','いりぐち','从外面进入里面的地方','an entrance leading inside','外から中へ入るところ。','駅の入口で地図を見る。',
            ['走到外面的地方','存放行李的柜子','购买饮料的机器'],['an exit leading outside','a luggage locker','a drinks vending machine']]
    ].map(([id,set,group,word,kana,zh,en,ja,example,wrongZh,wrongEn]) => ({
        id,set,group,word,kana,meaning:{ja,zh,en},example,
        choices:{zh:[zh,...wrongZh],en:[en,...wrongEn]}
    }));
    const allWords = record => record?.protocol === previousProtocol ? previousWords : words;
    const byId = id => words.find(word => word.id === id) || previousWords.find(word => word.id === id);
    const isDaily = record => record?.protocol === protocol;
    const isLearning = record => isDaily(record) || record?.protocol === previousProtocol;
    const versionFor = record => record?.protocol === previousProtocol ? 'candidate-20261119' : materialVersion;
    function groupFor(assignment,method) {
        if (![1,2,3,4].includes(assignment) || !['cards','game'].includes(method)) return null;
        const cards = [1,4].includes(assignment) ? 'A' : 'B';
        return method === 'cards' ? cards : cards === 'A' ? 'B' : 'A';
    }
    const idsFor = (record,method) => allWords(record).filter(word => word.set === groupFor(record.assignment,method)).map(word => word.id);
    function shuffled(values) {
        const result = [...values];
        for (let i=result.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [result[i],result[j]]=[result[j],result[i]]; }
        return result;
    }
    function makeQuiz(ids) {
        return {items:shuffled(ids).map(id => ({id,choices:shuffled([0,1,2,3]),answer:null})),index:0,
            started_at:new Date().toISOString(),submitted_at:null,score:null};
    }
    const scoreAnswers = items => items.filter(item => item.answer === 0).length;
    function score(quiz,ids) {
        if (!quiz?.submitted_at) return null;
        return scoreAnswers(quiz.items.filter(item => !ids || ids.includes(item.id)));
    }
    root.KotobaStudyLearning = {protocol,previousProtocol,materialVersion,words,allWords,byId,isLearning,isDaily,versionFor,groupFor,idsFor,makeQuiz,scoreAnswers,score};
})(typeof window === 'undefined' ? globalThis : window);
