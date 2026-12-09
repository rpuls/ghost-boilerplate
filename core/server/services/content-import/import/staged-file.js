"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createImportFileStager = createImportFileStager;
const node_crypto_1 = __importDefault(require("node:crypto"));
function createImportFileStager(getStorage, downloadToTempFile) {
    return {
        async stage({ filePath, fileName }) {
            const storage = getStorage();
            const name = `content-csv-import-${node_crypto_1.default.randomUUID()}`;
            try {
                const url = await storage.save({ name, path: filePath }, storage.storagePath);
                return { key: storage.urlToPath(url), name: fileName };
            }
            catch (error) {
                await storage.delete(name).catch(() => { });
                throw error;
            }
        },
        download(file) {
            return downloadToTempFile(() => getStorage().readStream({ path: file.key }));
        },
        async remove(file) {
            await getStorage().delete(file.key);
        },
    };
}
