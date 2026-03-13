import { MaintenanceJob, Site, MaintenancePhoto, ChecklistItem, StringMeasurement } from '../types';
import { storageService } from './storageService';
import { DEFAULT_CHECKLIST } from '../constants';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, HeadingLevel, VerticalAlign } from 'docx';
import PptxGenJS from 'pptxgenjs';
import FileSaver from 'file-saver';
import * as XLSX from 'xlsx';
import { translations } from '../translations';

const base64ToUint8Array = (base64: string): Uint8Array => {
  const base64String = base64.split(',')[1];
  const binaryString = atob(base64String);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

export const exportService = {
  saveFile(blob: Blob, fileName: string) {
    const saveAs = (FileSaver as any).saveAs || FileSaver;
    if (typeof saveAs === 'function') {
      saveAs(blob, fileName);
    } else {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  },

  async downloadExcelPlanning(jobs: MaintenanceJob[], sites: Site[], year: number) {
    const fileName = `PLANNING_ANNUEL_GI_ENERGY_${year}.xlsx`;
    const annualJobs = jobs.filter(j => j.date.startsWith(year.toString()));
    
    const data = annualJobs.sort((a,b) => a.date.localeCompare(b.date)).map(job => {
      const site = sites.find(s => s.id === job.siteId);
      return {
        'Date': job.date,
        'Site': site?.name || 'Inconnu',
        'Adresse': site?.address || '-',
        'Puissance (kWp)': site?.capacitykWp || 0,
        'Équipe': job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', '),
        'Statut': job.status === 'completed' ? 'EFFECTUÉ' : 'PRÉVU',
        'Alarme Active': job.hasAlarm ? 'OUI' : 'NON'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Planning ${year}`);
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    this.saveFile(blob, fileName);
  },

  async importExcelPlanning(file: File, sites: Site[]): Promise<MaintenanceJob[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

          const importedJobs: MaintenanceJob[] = jsonData.map((row, index) => {
            const siteName = row['Site'] || '';
            const site = sites.find(s => s.name.toLowerCase() === siteName.toLowerCase());
            return {
              id: `import-${Date.now()}-${index}`,
              siteId: site?.id || 'unknown',
              date: row['Date'] || new Date().toISOString().split('T')[0],
              technicians: [],
              techniciansNames: row['Équipe'] || '',
              checklist: JSON.parse(JSON.stringify(DEFAULT_CHECKLIST)),
              photos: [],
              status: (row['Statut'] === 'EFFECTUÉ' ? 'completed' : 'planned') as 'completed' | 'planned',
              hasAlarm: row['Alarme Active'] === 'OUI',
              updatedAt: Date.now()
            };
          }).filter(j => j.siteId !== 'unknown');

          resolve(importedJobs);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  },

  generatePDF(job: MaintenanceJob, site: Site, lang: 'fr' | 'en' | 'ar' = 'fr') {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Veuillez autoriser les fenêtres surgissantes pour l'export.");
      return;
    }

    const t = (key: string) => (translations[lang] as any)[key] || key;
    const cleanSiteName = site.name.replace(/[^a-z0-9]/gi, '_').toUpperCase();
    printWindow.document.title = `GI_ENERGY_RAPPORT_${job.date}_${cleanSiteName}`;

    const appLogo = storageService.getLogo();
    const giLogoHtml = appLogo ? `<img src="${appLogo}" style="height: 65px;" />` : '<div style="font-weight:900; color:#000; font-size:24px;">GI ENERGY</div>';
    const clientLogoHtml = site.clientLogo ? `<img src="${site.clientLogo}" style="height: 65px;" />` : '<div style="font-weight:900; color:#ccc; font-size:18px;">CLIENT</div>';
    
    const photosBefore = job.photos.filter(p => p.type === 'before');
    const photosAfter = job.photos.filter(p => p.type === 'after');
    const techNames = job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', ');

    const groupedChecklist = job.checklist.reduce((acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, ChecklistItem[]>);

    const checklistSectionsHtml = Object.entries(groupedChecklist).map(([category, items]) => {
      const catComment = job.categoryComments?.[category];
      const catPhotos = job.photos.filter(p => p.category === category);
      
      return `
      <div style="margin-top: 25px; page-break-inside: avoid; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: #f8f9fa; padding: 10px 15px; border-bottom: 2px solid #000; font-size: 11px; font-weight: 900; text-transform: uppercase; color: #f97316;">
          ${t(category)}
        </div>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #fafafa;">
              <th style="width: 70%; padding: 8px; font-size: 8px; text-align: left; border-bottom: 1px solid #ddd;">Action</th>
              <th style="width: 30%; padding: 8px; font-size: 8px; text-align: center; border-bottom: 1px solid #ddd;">Statut</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td style="padding: 6px 8px; font-size: 9px; border-bottom: 1px solid #f0f0f0;">${t(item.id)}</td>
                <td style="padding: 6px 8px; font-size: 9px; text-align: center; border-bottom: 1px solid #f0f0f0;">
                  <span style="padding: 2px 6px; border-radius: 4px; font-size: 7px; font-weight: 800; background: ${item.status === 'ok' ? '#000' : item.status === 'issue' ? '#f97316' : '#eee'}; color: ${item.status === 'na' ? '#888' : '#fff'};">
                    ${item.status === 'ok' ? 'CONFORME' : item.status === 'issue' ? 'DÉFAUT' : 'N/A'}
                  </span>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        ${(catComment || catPhotos.length > 0) ? `
          <div style="padding: 12px; background: #fff;">
            ${catComment ? `<div style="font-size: 9px; color: #444; margin-bottom: 8px; border-left: 2px solid #f97316; padding-left: 8px;"><strong>Observations:</strong> ${catComment}</div>` : ''}
            ${catPhotos.length > 0 ? `
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                ${catPhotos.map(p => `<img src="${p.url}" style="width: 120px; height: 90px; object-fit: cover; border-radius: 6px; border: 1px solid #ddd;" />`).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `}).join('');

    const htmlContent = `
      <html>
        <head>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
            body { font-family: 'Inter', sans-serif; color: #000; line-height: 1.4; margin: 0; padding: 0; }
            .page { padding: 40px; min-height: 297mm; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 4px solid #000; padding-bottom: 20px; margin-bottom: 30px; }
            .logo-container { width: 180px; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 30px; }
            .info-card { padding: 12px; border: 2px solid #000; border-left: 6px solid #f97316; border-radius: 8px; }
            .info-card h3 { margin: 0 0 4px; font-size: 8px; font-weight: 900; text-transform: uppercase; color: #888; }
            .info-card p { margin: 0; font-size: 11px; font-weight: 700; }
            .section-header { margin: 30px 0 10px; border-bottom: 2px solid #000; padding-bottom: 5px; font-size: 12px; font-weight: 900; text-transform: uppercase; color: #000; }
            .gallery { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
            .photo-box { height: 140px; border: 1px solid #000; border-radius: 8px; overflow: hidden; position: relative; }
            .photo-box img { width: 100%; height: 100%; object-fit: cover; }
            @media print { .page { page-break-after: always; } }
          </style>
        </head>
        <body>
          <div class="page">
            <div class="header">
              <div class="logo-container">${giLogoHtml}</div>
              <div style="text-align: center;">
                <h1 style="margin:0; font-size: 18px; font-weight: 900; text-transform: uppercase;">Rapport de Maintenance</h1>
                <p style="margin:5px 0 0; font-size: 10px; font-weight: 700; color: #f97316;">${site.name} - ${job.date}</p>
              </div>
              <div class="logo-container" style="text-align: right;">${clientLogoHtml}</div>
            </div>
            
            <div class="info-grid">
              <div class="info-card"><h3>Site</h3><p>${site.name}</p></div>
              <div class="info-card"><h3>Techniciens</h3><p>${techNames}</p></div>
              <div class="info-card"><h3>Localisation</h3><p>${site.address}</p></div>
              <div class="info-card"><h3>Puissance</h3><p>${site.capacitykWp} kWp</p></div>
            </div>
            
            <div class="section-header">État Initial (Avant)</div>
            <div class="gallery">
              ${photosBefore.map(p => `<div class="photo-box"><img src="${p.url}" /></div>`).join('') || '<p style="font-size: 10px; color: #999;">Aucune photo</p>'}
            </div>

            <div class="section-header">État Final (Après)</div>
            <div class="gallery">
              ${photosAfter.map(p => `<div class="photo-box"><img src="${p.url}" /></div>`).join('') || '<p style="font-size: 10px; color: #999;">Aucune photo</p>'}
            </div>

            <div class="section-header">Conclusions Générales</div>
            <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; font-size: 10px; min-height: 60px;">
              ${job.technicalObservations ? job.technicalObservations.replace(/\n/g, '<br/>') : 'RAS'}
            </div>

            <div style="page-break-before: always;"></div>
            <div class="section-header">Détail des vérifications par section</div>
            ${checklistSectionsHtml}

            <!-- Signature Section -->
            <div style="margin-top: 50px; page-break-inside: avoid;">
              <div class="section-header">Signatures</div>
              <div style="display: flex; justify-content: space-between; gap: 40px; margin-top: 20px;">
                <div style="flex: 1; border: 1px solid #000; padding: 15px; border-radius: 8px; min-height: 120px;">
                  <p style="margin: 0 0 10px; font-size: 9px; font-weight: 900; text-transform: uppercase; color: #888;">Signature Chef d'équipe</p>
                  <div style="border-bottom: 1px solid #ddd; margin-top: 60px;"></div>
                  <p style="margin-top: 5px; font-size: 8px; font-weight: 700;">Nom : ____________________</p>
                </div>
                <div style="flex: 1; border: 1px solid #000; padding: 15px; border-radius: 8px; min-height: 120px;">
                  <p style="margin: 0 0 10px; font-size: 9px; font-weight: 900; text-transform: uppercase; color: #888;">Signature Responsable Maintenance</p>
                  <div style="border-bottom: 1px solid #ddd; margin-top: 60px;"></div>
                  <p style="margin-top: 5px; font-size: 8px; font-weight: 700;">Nom : ____________________</p>
                </div>
              </div>
            </div>
          </div>
          <script>window.onload = () => { setTimeout(() => window.print(), 500); }</script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  },

  /**
   * Generates a Word Blob for a maintenance job and site.
   */
  async getWordBlob(job: MaintenanceJob, site: Site): Promise<Blob> {
    const techList = job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', ');
    const giLogo = storageService.getLogo();
    const clientLogo = site.clientLogo;

    const headerCells: TableCell[] = [];
    if (giLogo) {
      headerCells.push(new TableCell({
        children: [new Paragraph({ children: [new ImageRun({ data: base64ToUint8Array(giLogo), transformation: { width: 100, height: 60 } } as any)], alignment: AlignmentType.LEFT })],
        borders: { top: { style: 'none' }, bottom: { style: 'none' }, left: { style: 'none' }, right: { style: 'none' } }
      }));
    }
    headerCells.push(new TableCell({
      children: [new Paragraph({ children: [new TextRun({ text: "RAPPORT DE MAINTENANCE", bold: true, size: 28 }), new TextRun({ text: `\nSITE : ${site.name}`, size: 16 })], alignment: AlignmentType.CENTER })],
      borders: { top: { style: 'none' }, bottom: { style: 'none' }, left: { style: 'none' }, right: { style: 'none' } }
    }));
    if (clientLogo) {
      headerCells.push(new TableCell({
        children: [new Paragraph({ children: [new ImageRun({ data: base64ToUint8Array(clientLogo), transformation: { width: 100, height: 60 } } as any)], alignment: AlignmentType.RIGHT })],
        borders: { top: { style: 'none' }, bottom: { style: 'none' }, left: { style: 'none' }, right: { style: 'none' } }
      }));
    }

    const children: any[] = [
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: headerCells })] }),
      new Paragraph({ text: `Date: ${job.date}`, spacing: { before: 400 } }),
      new Paragraph({ text: `Équipe: ${techList}` }),
      new Paragraph({ text: "1. CHECKLIST", heading: HeadingLevel.HEADING_2, spacing: { before: 400, after: 200 } }),
    ];

    const checklistRows = job.checklist.filter(i => i.status !== 'pending').map(item => (
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(item.label)] }),
          new TableCell({ children: [new Paragraph({ text: item.status.toUpperCase(), alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph(item.comment || '-')] }),
        ],
      })
    ));
    
    children.push(new Table({ 
        width: { size: 100, type: WidthType.PERCENTAGE }, 
        rows: [
            new TableRow({ children: [new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Point", bold: true })] })] }), new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Statut", bold: true })] })] }), new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Commentaire", bold: true })] })] })] }),
            ...checklistRows
        ] 
    }));

    const doc = new Document({ sections: [{ children }] });
    return await Packer.toBlob(doc);
  },

  async downloadWord(job: MaintenanceJob, site: Site) {
    const fileName = `RAPPORT_${site.name.replace(/\s+/g, '_')}_${job.date}.docx`;
    const blob = await this.getWordBlob(job, site);
    this.saveFile(blob, fileName);
  },

  async downloadPPT(job: MaintenanceJob, site: Site) {
    const PptxClass = (PptxGenJS as any).default || PptxGenJS;
    const pptx = new PptxClass();
    const fileName = `PRESENTATION_${site.name.replace(/\s+/g, '_')}_${job.date}.pptx`;
    const techList = job.techniciansNames || job.technicians.map(t => `${t.firstName} ${t.lastName}`).join(', ');
    const giLogo = storageService.getLogo();
    const clientLogo = site.clientLogo;

    const slideTitle = pptx.addSlide();
    if (giLogo) slideTitle.addImage({ data: giLogo, x: 0.5, y: 0.2, w: 1.5, h: 0.8 });
    if (clientLogo) slideTitle.addImage({ data: clientLogo, x: 8, y: 0.2, w: 1.5, h: 0.8 });
    slideTitle.addText("RAPPORT DE MAINTENANCE", { x: 0.5, y: 1.8, w: 9, h: 1, fontSize: 36, bold: true, color: 'f97316', align: 'center' });
    slideTitle.addText(site.name.toUpperCase(), { x: 0.5, y: 2.8, w: 9, h: 0.5, fontSize: 24, bold: true, align: 'center' });
    slideTitle.addText(`Équipe: ${techList} | Date: ${job.date}`, { x: 0.5, y: 3.5, w: 9, h: 0.5, fontSize: 14, color: '666666', align: 'center' });
    pptx.writeFile({ fileName });
  }
};