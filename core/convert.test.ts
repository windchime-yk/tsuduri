import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import { join } from "@std/path";
import { parse } from "@std/csv/parse";
import { convertJsonToTextData, parsedCsvToJson, readFile } from "./convert.ts";
import type { InputUserDictionary } from "./model.ts";

const testDir = import.meta.dirname!;

describe("ユーザーから受け取ったCSVをJSONに変換する", () => {
  it("CSV文字列をJSON配列に変換する", () => {
    const VALID_CSV =
      `type,word,reading,isSuppress,isSuggest,description\n人名,遊馬賀樋香,あそまかといか,NO,NO,なんとなく思いついた名前\n姓,遊馬賀,あそまか,NO,NO,なんとなく思いついた名前\n名,樋香,といか,NO,NO,なんとなく思いついた名前`;

    expect(parsedCsvToJson(VALID_CSV)).toEqual([
      {
        type: "人名",
        word: "遊馬賀樋香",
        reading: "あそまかといか",
        isSuppress: "NO",
        isSuggest: "NO",
        description: "なんとなく思いついた名前",
      },
      {
        type: "姓",
        word: "遊馬賀",
        reading: "あそまか",
        isSuppress: "NO",
        isSuggest: "NO",
        description: "なんとなく思いついた名前",
      },
      {
        type: "名",
        word: "樋香",
        reading: "といか",
        isSuppress: "NO",
        isSuggest: "NO",
        description: "なんとなく思いついた名前",
      },
    ]);
  });
});

describe("IMEごとのユーザー辞書データに変換", () => {
  const INPUT: InputUserDictionary[] = [
    {
      type: "人名",
      word: "遊馬賀樋香",
      reading: "あそまかといか",
      isSuppress: "NO",
      isSuggest: "NO",
      description: "なんとなく思いついた名前",
    },
    {
      type: "姓",
      word: "遊馬賀",
      reading: "あそまか",
      isSuppress: "YES",
      isSuggest: "NO",
      description: "なんとなく思いついた名前",
    },
    {
      type: "名",
      word: "樋香",
      reading: "といか",
      isSuppress: "NO",
      isSuggest: "YES",
      description: "なんとなく思いついた名前",
    },
    {
      type: "カ行五段動詞",
      word: "書かない",
      reading: "かかない",
      isSuppress: "NO",
      isSuggest: "NO",
      description: "typeの出し分けテスト",
    },
  ];

  it("Google IME形式に変換する", () => {
    expect(convertJsonToTextData(INPUT, "Google IME")).toBe(
      "あそまかといか\t遊馬賀樋香\t人名\nあそまか\t遊馬賀\t抑制単語\nといか\t樋香\tサジェストのみ\nかかない\t書かない\t動詞カ行五段\n",
    );
  });
  it("macOS IME形式に変換する", () => {
    expect(convertJsonToTextData(INPUT, "macOS IME")).toBe(
      "あそまかといか,遊馬賀樋香,人名\nあそまか,遊馬賀,姓\nといか,樋香,名\nかかない,書かない,カ行五段\n",
    );
  });
  it("macOS IME形式では半角のカンマ、引用符、空白を含む項目を引用符で囲む", () => {
    const input: InputUserDictionary[] = [
      { ...INPUT[0], type: "普通名詞", reading: "せんえん", word: "1,000円" },
      { ...INPUT[0], type: "記号", reading: "せい", word: 'say "hi"' },
      { ...INPUT[0], type: "記号", reading: "いんち", word: '12"' },
      { ...INPUT[0], type: "地名", reading: "にゅーよーく", word: "New York" },
    ];
    const output = convertJsonToTextData(input, "macOS IME");
    expect(output).toBe(
      'せんえん,"1,000円",普通名詞\nせい,"say ""hi""",その他の固有名詞\nいんち,"12""",その他の固有名詞\nにゅーよーく,"New York",単純地名\n',
    );
    expect(parse(output)).toEqual([
      ["せんえん", "1,000円", "普通名詞"],
      ["せい", 'say "hi"', "その他の固有名詞"],
      ["いんち", '12"', "その他の固有名詞"],
      ["にゅーよーく", "New York", "単純地名"],
    ]);
  });
  it("TSV形式では半角のカンマ、引用符、空白をそのまま出力する", () => {
    const input = [{ ...INPUT[0], word: 'Hello, "world"' }];
    expect(convertJsonToTextData(input, "Google IME")).toBe(
      'あそまかといか\tHello, "world"\t人名\n',
    );
  });
  it("Microsoft IME形式に変換する", () => {
    expect(convertJsonToTextData(INPUT, "Microsoft IME")).toBe(
      "あそまかといか\t遊馬賀樋香\t人名\tなんとなく思いついた名前\nあそまか\t遊馬賀\t姓\tなんとなく思いついた名前\nといか\t樋香\t名\tなんとなく思いついた名前\nかかない\t書かない\tか行五段\ttypeの出し分けテスト\n",
    );
  });
  it("GBoard形式に変換する", () => {
    expect(convertJsonToTextData(INPUT, "GBoard")).toBe(
      "あそまかといか\t遊馬賀樋香\tja-JP\nあそまか\t遊馬賀\tja-JP\nといか\t樋香\tja-JP\nかかない\t書かない\tja-JP\n",
    );
  });
});

describe("ファイル読み込み", () => {
  it("CSVファイルを文字列として読み込む", async () => {
    expect(await readFile(join(testDir, "test/mock/private.csv"))).toBe(
      "type,word,reading,isSuppress,isSuggest,description\n人名,遊馬賀樋香,あそまかといか,NO,NO,なんとなく思いついた名前\n姓,遊馬賀,あそまか,NO,NO,なんとなく思いついた名前\n名,樋香,といか,NO,NO,なんとなく思いついた名前",
    );
  });
});
