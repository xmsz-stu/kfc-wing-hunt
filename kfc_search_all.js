const fs = require('fs');
const path = require('path');

// 辅助函数：睡眠一段时间
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// 核心搜索函数
async function searchKFC(name, lat, lng, keyword) {
    console.log(`\n--- 正在搜索位置: ${name} (${lat}, ${lng}) | 关键词: ${keyword} ---`);
    const payload = {
        "portalType": "WAP",
        "channelName": "Mobile Web",
        "channelId": "13",
        "brand": "KFC_PRE",
        "business": "preorder",
        "sessionId": "m7sWsMSinUXBh8VQsUBrJdzg1K9X8sv7",
        "deviceId": "yz1SWxG_DTGgO_8IfQzcT",
        "clientVersion": "v6.123(7008e48a)",
        "fversion": "251029",
        "versionNum": "5",
        "timeA": "",
        "mylng": lng.toString(),
        "mylat": lat.toString(),
        "joniner": false,
        "weatherType": 0,
        "searchType": 0,
        "keyWord": keyword,
        "env": "ks",
        "encodeList": [],
        "isFromCustomerClient": true,
        "secretKey": "kfc"
    };

    try {
        const response = await fetch('https://order.kfc.com.cn/preorder-portal/api/v2/menu/intelligentSearch', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': 'route-cell=yumc3'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const results = await response.json();


        const menuList = results.data.menuData[0].menuList
        const foundedList = menuList.filter(item => {
            return item.nameCn.indexOf(productName) > -1
        })



        if (foundedList.length > 0) {
            console.log(`✅ 找到 ${foundedList.length} 个相关项目:`);
            foundedList.forEach(item => {
                console.log(`- 门店: ${results.data.storeName || name} (${results.data.storeCode}) | 商品: ${item.nameCn}, 价格: ${item.price}`);
            });
            return true; // 找到了
        } else {
            console.log(`❌ 该位置附近门店未搜到『${keyword}』。`);
            if (results.errorMsg) console.log("分析信息:", results.errorMsg);
            return false;
        }
    } catch (error) {
        console.error("⚠️ 请求失败:", error.message);
        return false;
    }
}


const productName = '翅尖'
async function runSearchAll() {
    const cityJsonPath = path.join(__dirname, 'city.json');
    const today = new Date().toISOString().split('T')[0];
    const historyFileName = `已检查-${today}.json`;
    const historyPath = path.join(__dirname, historyFileName);

    if (!fs.existsSync(cityJsonPath)) {
        console.error(`错误: 找不到文件 ${cityJsonPath}`);
        return;
    }

    // 1. 加载所有历史记录以避免重复检查
    const checkedStoreCodes = new Set();
    const files = fs.readdirSync(__dirname);
    files.forEach(file => {
        if (file.startsWith('已检查-') && file.endsWith('.json')) {
            try {
                const history = JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'));
                if (history.checkedCodes) {
                    history.checkedCodes.forEach(code => checkedStoreCodes.add(code));
                }
            } catch (e) {
                console.error(`读取历史文件 ${file} 失败:`, e.message);
            }
        }
    });

    const cityData = JSON.parse(fs.readFileSync(cityJsonPath, 'utf8'));
    const allStores = cityData.data.stores;

    // 2. 过滤掉已检查的门店
    const storesToSearch = allStores.filter(s => !checkedStoreCodes.has(s.storecode));

    console.log(`总门店数: ${allStores.length} | 已检查: ${checkedStoreCodes.size} | 本次需查询: ${storesToSearch.length}`);

    if (storesToSearch.length === 0) {
        console.log("所有门店已检查完毕，无需运行。");
        return;
    }

    const foundStores = [];
    const thisRunCheckedCodes = [];

    for (let i = 0; i < storesToSearch.length; i++) {
        const store = storesToSearch[i];
        const success = await searchKFC(store.storename, store.lat, store.lng, productName);

        thisRunCheckedCodes.push(store.storecode);
        if (success) {
            foundStores.push({
                name: store.storename,
                code: store.storecode,
                lat: store.lat,
                lng: store.lng,
                time: new Date().toLocaleString()
            });
        }

        // 每一个门店检查完后立即保存，确保数据绝对安全
        saveHistory(historyPath, thisRunCheckedCodes, foundStores);

        // 随机间隔 1-3 秒
        const delay = Math.floor(Math.random() * 2000) + 1000;
        if (i < storesToSearch.length - 1) {
            console.log(`等待 ${delay}ms 后进行下一次查询... (${i + 1}/${storesToSearch.length})`);
            await sleep(delay);
        }
    }

    console.log('\n=======================================');
    console.log(`搜索完毕！本次新查询 ${thisRunCheckedCodes.length} 个门店。`);
    if (foundStores.length > 0) {
        console.log(`发现『${productName}』的门店: \n- ${foundStores.map(s => s.name).join('\n- ')}`);
        console.log(`结果已记录至: ${historyFileName}`);
    } else {
        console.log(`本次查询的所有门店均未发现『${productName}』。`);
    }
    console.log('=======================================');
}

// 保存历史记录的函数
function saveHistory(filePath, checkedCodes, foundDetails) {
    let existingData = { checkedCodes: [], results: [] };
    if (fs.existsSync(filePath)) {
        try {
            existingData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } catch (e) { }
    }

    // 合并并去重
    const newCheckedCodes = Array.from(new Set([...existingData.checkedCodes, ...checkedCodes]));
    const newResults = [...existingData.results];

    foundDetails.forEach(detail => {
        if (!newResults.find(r => r.code === detail.code)) {
            newResults.push(detail);
        }
    });

    fs.writeFileSync(filePath, JSON.stringify({
        lastUpdate: new Date().toLocaleString(),
        checkedCodes: newCheckedCodes,
        results: newResults
    }, null, 4));
}

runSearchAll();
