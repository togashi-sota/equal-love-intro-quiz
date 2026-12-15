// node --import ./loader.mjs で読み込み、hooks.mjs を登録する（エミュレーター検証専用。本番アプリでは使わない）。
import { register } from "node:module";

register("./hooks.mjs", import.meta.url);
