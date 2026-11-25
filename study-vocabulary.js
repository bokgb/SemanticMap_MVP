(function () {
    'use strict';
    const words = [
        ['pen', 'writing', 'ペン', 'ぺん', '笔', '字を書く道具。', 'ペンで手紙を書く。', 'pen.jpg'],
        ['paper', 'writing', '紙', 'かみ', '纸', '字や絵を書くもの。', '紙に手紙を書く。'],
        ['letter', 'writing', '手紙', 'てがみ', '信', '人に気持ちを伝える文。', '友だちに手紙を書く。'],
        ['write', 'writing', '書く', 'かく', '写', '字や文を紙に残す。', 'ペンで手紙を書く。'],
        ['deliver', 'writing', '届ける', 'とどける', '送达', '相手のいる場所まで持っていく。', '手紙を駅に届ける。'],
        ['bread', 'breakfast', 'パン', 'ぱん', '面包', '朝ごはんにも食べる食べもの。', '朝ごはんにパンを食べる。', 'bread.jpg'],
        ['rice', 'breakfast', 'ごはん', 'ごはん', '米饭／饭', '炊いた米。または食事のこと。', '朝ごはんを食べる。'],
        ['eat', 'breakfast', '食べる', 'たべる', '吃', '食べものを口に入れる。', '朝ごはんにパンを食べる。'],
        ['flower', 'discovery', '花', 'はな', '花', '植物に咲く、色のある部分。', '公園で花を見つける。', 'flower.jpg'],
        ['tree', 'discovery', '木', 'き', '树', '太い幹や枝、葉がある植物。', '公園で木を見つける。', 'tree.jpg'],
        ['leaf', 'discovery', '葉っぱ', 'はっぱ', '叶子', '木や草についている葉。', '緑の葉っぱを見つける。', 'leaf.jpg'],
        ['park', 'discovery', '公園', 'こうえん', '公园', '散歩したり休んだりする場所。', '公園で木を見つける。'],
        ['find', 'discovery', '見つける', 'みつける', '找到／发现', '探しているものなどを見て知る。', '公園で花を見つける。'],
        ['coffee', 'drinks', 'コーヒー', 'こーひー', '咖啡', 'コーヒー豆から作る飲みもの。', '休み時間にコーヒーを飲む。', 'coffee.png'],
        ['tea', 'drinks', 'お茶', 'おちゃ', '茶', '茶の葉から作る飲みもの。', 'コンビニで買ったお茶を飲む。'],
        ['water', 'drinks', '水', 'みず', '水', 'のどがかわいたときに飲むもの。', '冷たい水を飲む。'],
        ['drink', 'drinks', '飲む', 'のむ', '喝', '水などを口から体に入れる。', 'コンビニで買ったお茶を飲む。'],
        ['store', 'drinks', 'コンビニ', 'こんびに', '便利店', '飲みものや食べものを買える店。', 'コンビニでお茶を買う。'],
        ['station', 'destination', '駅', 'えき', '车站', '電車に乗ったり降りたりする場所。', '地図を見て駅に行く。', 'ibaraki-station.png'],
        ['map', 'destination', '地図', 'ちず', '地图', '場所や道を表したもの。', '地図を見て駅に行く。']
    ].map(([id, group, word, kana, zh, ja, example, photo]) => ({
        id, group, word, kana, meaning: { ja, zh }, example,
        photo: photo ? 'assets/sample-photos/' + photo : null
    }));
    const groups = [
        { id: 'writing', title: ['手紙を書く', '写信'], story: ['紙とペンがあれば、手紙を書けるね。友だちに届けたいな。', '有纸和笔，就能写信了。真想把信送给朋友。'] },
        { id: 'breakfast', title: ['朝ごはん', '早餐'], story: ['朝ごはんの時間だ。パンを食べて、元気を出そう。', '到早餐时间了。吃点面包，打起精神吧。'] },
        { id: 'discovery', title: ['道での発見', '路上的发现'], story: ['公園で、花や木、葉っぱを見つけたよ。手紙に書こう。', '在公园发现了花、树和叶子。把它们写进信里吧。'] },
        { id: 'drinks', title: ['ひと休み', '休息一下'], story: ['コンビニには、水やお茶があるね。コーヒーも飲みたいな。', '便利店里有水和茶。也想喝点咖啡呢。'] },
        { id: 'destination', title: ['駅へ届ける', '送到车站'], story: ['地図を見て、駅へ行こう。友だちに手紙を届けるんだ。', '看看地图，去车站吧。要把信送到朋友手里。'] }
    ];
    const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const pick = (pair, language) => pair[language === 'zh' ? 1 : 0];
    function wordContent(word, language, image = false, meaningLanguage = language) {
        return `${image && word.photo ? `<img class="study-word-photo" src="${word.photo}" alt="${escape(word.word)}">` : ''}
            <h2><ruby>${escape(word.word)}<rt>${escape(word.kana)}</rt></ruby></h2>
            <p class="study-meaning">${escape(word.meaning[meaningLanguage] || word.meaning[language])}</p>
            <p class="study-example" lang="ja">${escape(word.example)}</p>`;
    }
    const learning = window.KotobaStudyLearning;
    const wordsFor = (record,method) => learning?.isLearning(record) ? learning.idsFor(record,method).map(learning.byId) : words;
    window.KotobaStudyVocabulary = { version:learning?.protocol || 'day1-20-v1', words, groups, escape, pick, wordContent, wordsFor };
})();
