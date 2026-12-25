import { NextFunction, Request, Response } from 'express';
import multer from 'multer';

const upload = multer({
    storage: multer.memoryStorage(), // Simpan file sementara di RAM (buffer)
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype.includes('excel') || /\.(xlsx|xls)$/i.test(file.originalname)) cb(null, true);
        else cb(new Error('Format file tidak didukung.'));
    }
});

// Menerima satu file Excel dan menjelaskan penyebabnya bila ditolak.
export function uploadExcel(field: string) {
    const receive = upload.single(field);
    return (req: Request, res: Response, next: NextFunction) => receive(req, res, (error: unknown) => {
        if (!error) return next();
        const code = (error as { code?: string }).code;
        res.status(400).json({ message: code === 'LIMIT_FILE_SIZE'
            ? 'Ukuran Excel maksimal 5 MB. Kecilkan file atau bagi menjadi beberapa file, lalu unggah lagi.'
            : 'File ini bukan Excel. Unggah satu file berakhiran .xlsx atau .xls, sebaiknya dari template yang disediakan.' });
    });
}
