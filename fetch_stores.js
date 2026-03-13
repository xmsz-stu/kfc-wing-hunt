const fs = require('fs');
const path = require('path');

async function fetchAllStores() {
    const url = "https://kfcoo.oreo20.cn/h5api/store/list";
    const headers = {
        "accept": "*/*",
        "accept-language": "zh-CN,zh;q=0.9,en;q=0.8,zh-TW;q=0.7",
        "content-type": "application/json",
        "platform": "H5",
        "priority": "u=1, i",
        "sec-ch-ua": "\"Not:A-Brand\";v=\"99\", \"Google Chrome\";v=\"145\", \"Chromium\";v=\"145\"",
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": "\"macOS\"",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-site"
    };

    let allStores = [];
    let currentPage = 1;
    let totalPages = 1;

    console.log("开始获取门店信息...");

    do {
        console.log(`正在获取第 ${currentPage} 页...`);
        const body = {
            "gbCityCode": "350200",
            "page": currentPage,
            "keyword": "",
            "latitude": "",
            "longitude": "",
            "token": "",
            "uniacid": "1"
        };

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: headers,
                body: JSON.stringify(body)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const json = await response.json();
            if (json.code !== 0) {
                throw new Error(`API error! message: ${json.message}`);
            }

            const records = json.data.records;
            totalPages = json.data.pages;

            const mappedStores = records.map(record => ({
                storecode: record.storeCode,
                storename: record.storeName,
                lat: record.lat.toString(),
                lng: record.lng.toString()
            }));

            allStores = allStores.concat(mappedStores);
            currentPage++;

            // 稍微停顿一下，避免过快触发频率限制
            await new Promise(resolve => setTimeout(resolve, 500));

        } catch (error) {
            console.error(`获取第 ${currentPage} 页失败:`, error.message);
            break;
        }
    } while (currentPage <= totalPages);

    console.log(`共获取到 ${allStores.length} 个门店信息。`);

    const cityJsonPath = path.join(__dirname, 'city.json');
    let cityData = {
        code: 0,
        data: {
            stores: []
        }
    };

    // 如果原文件存在，尝试保留一些其他字段（如 labels）
    if (fs.existsSync(cityJsonPath)) {
        try {
            const existingContent = JSON.parse(fs.readFileSync(cityJsonPath, 'utf8'));
            cityData = { ...existingContent, ...cityData };
        } catch (e) {
            console.warn("读取现有 city.json 失败，将创建新文件。");
        }
    }

    cityData.data.stores = allStores;

    fs.writeFileSync(cityJsonPath, JSON.stringify(cityData, null, 4), 'utf8');
    console.log(`数据已保存至 ${cityJsonPath}`);
}

fetchAllStores();
