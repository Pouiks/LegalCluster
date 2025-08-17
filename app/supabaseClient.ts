import { createClient } from '@supabase/supabase-js';

// Hardcoded values for testing
const supabaseUrl = 'https://cgkzdhnxwguubjvtnjvw.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNna3pkaG54d2d1dWJqdnRuanZ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUyNDMzMzcsImV4cCI6MjA3MDgxOTMzN30.IY3YqJ2IcUhPrrWBMODsCXk7LhDKBbbrkm3exN67FYM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type DocType =
    | 'owner_contract'
    | 'lease'
    | 'rent_invoice'
    | 'charge_invoice'
    | 'work_invoice'
    | 'garbage_tax'
    | 'other';

export async function uploadLotDocument(params: {
    lotId: number;
    title: string;
    docType: DocType;
    documentDate?: string; // YYYY-MM-DD
    file: File | Blob;
    fileName?: string;
}) {
    const { lotId, title, docType, documentDate, file } = params;
    const fileName = params.fileName || (file instanceof File ? file.name : 'document.pdf');

    const { data: inserted, error: insertErr } = await supabase
        .from('documents')
        .insert([{ lot_id: lotId, doc_type: docType, title, document_date: documentDate ?? null }])
        .select()
        .single();
    if (insertErr) throw insertErr;

    const docId = (inserted as any).id as number;
    const objectPath = `lot/${lotId}/doc/${docId}/${encodeURIComponent(fileName)}`;

    const { error: uploadErr } = await supabase.storage.from('documents').upload(objectPath, file as any, { upsert: false });
    if (uploadErr) throw uploadErr;

    const { error: updateErr } = await supabase
        .from('documents')
        .update({ storage_path: objectPath })
        .eq('id', docId);
    if (updateErr) throw updateErr;

    return { id: docId, storage_path: objectPath };
}

export async function listAccessibleLotDocuments(lotId: number) {
    const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('lot_id', lotId);
    if (error) throw error;
    return data || [];
}

export async function downloadDocumentFile(storagePath: string) {
    const { data, error } = await supabase.storage.from('documents').download(storagePath);
    if (error) throw error;
    return data; // Blob
} 