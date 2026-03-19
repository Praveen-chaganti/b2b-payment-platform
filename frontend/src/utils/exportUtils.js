/**
 * Export utilities for generating PDF and CSV reports
 */

import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import Papa from 'papaparse'

/**
 * Export data to CSV format
 * @param {Array} data - Array of objects to export
 * @param {string} filename - Output filename
 * @param {Array} columns - Column headers
 */
export const exportToCSV = (data, filename, columns = null) => {
  try {
    // Prepare data for CSV
    const csvData = data.map(item => {
      if (columns) {
        const row = {}
        columns.forEach(col => {
          row[col.label] = item[col.key] || ''
        })
        return row
      }
      return item
    })

    // Generate CSV using PapaParse
    const csv = Papa.unparse(csvData)

    // Create blob and download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)

    link.setAttribute('href', url)
    link.setAttribute('download', `${filename}.csv`)
    link.style.visibility = 'hidden'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } catch (error) {
    console.error('Error exporting to CSV:', error)
    throw error
  }
}

/**
 * Export table to PDF
 * @param {HTMLElement} element - HTML element to convert to PDF
 * @param {string} filename - Output filename
 * @param {string} title - PDF title
 */
export const exportTableToPDF = async (element, filename, title = 'Report') => {
  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff'
    })

    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    })

    const imgWidth = 297 // A4 landscape width in mm
    const pageHeight = 210
    const imgHeight = (canvas.height * imgWidth) / canvas.width

    let heightLeft = imgHeight
    let position = 0

    // Add title
    pdf.setFontSize(16)
    pdf.text(title, 14, 15)
    pdf.setFontSize(10)
    pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 22)

    // Add content
    pdf.addImage(imgData, 'PNG', 0, 30, imgWidth - 10, imgHeight)
    heightLeft -= pageHeight - 30

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight
      pdf.addPage()
      pdf.addImage(imgData, 'PNG', 0, position + 30, imgWidth - 10, imgHeight)
      heightLeft -= pageHeight
    }

    pdf.save(`${filename}.pdf`)
  } catch (error) {
    console.error('Error exporting to PDF:', error)
    throw error
  }
}

/**
 * Export data to PDF with custom table format
 * @param {Array} data - Array of objects to export
 * @param {string} filename - Output filename
 * @param {string} title - Report title
 * @param {Array} columns - Column configuration
 */
export const exportDataToPDF = (data, filename, title, columns) => {
  try {
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    })

    // Title
    pdf.setFontSize(16)
    pdf.text(title, 14, 15)

    // Metadata
    pdf.setFontSize(10)
    pdf.setTextColor(100)
    pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 22)
    pdf.text(`Total Records: ${data.length}`, 14, 28)

    // Reset text color
    pdf.setTextColor(0)

    // Table headers
    let y = 35
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const cellPadding = 3
    const columnWidth = (pageWidth - 28) / columns.length

    // Draw headers
    pdf.setFontSize(11)
    pdf.setFont(undefined, 'bold')
    pdf.setFillColor(230, 230, 230)

    columns.forEach((col, index) => {
      const x = 14 + index * columnWidth
      pdf.rect(x, y - cellPadding, columnWidth, 7, 'F')
      pdf.text(col.label, x + cellPadding, y + 2, { maxWidth: columnWidth - cellPadding * 2 })
    })

    // Draw rows
    pdf.setFont(undefined, 'normal')
    pdf.setFontSize(9)
    y += 7

    data.forEach((row, rowIndex) => {
      if (y > pageHeight - 20) {
        pdf.addPage()
        y = 15
      }

      columns.forEach((col, colIndex) => {
        const x = 14 + colIndex * columnWidth
        const value = row[col.key] || '-'
        pdf.text(String(value), x + cellPadding, y + 2, { maxWidth: columnWidth - cellPadding * 2 })
      })

      y += 6
    })

    pdf.save(`${filename}.pdf`)
  } catch (error) {
    console.error('Error exporting data to PDF:', error)
    throw error
  }
}

/**
 * Generate a financial summary report
 * @param {Object} summary - Summary data
 * @param {string} filename - Output filename
 */
export const generateFinancialReport = (summary, filename = 'financial-report') => {
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    const pageWidth = pdf.internal.pageSize.getWidth()
    let y = 15

    // Title
    pdf.setFontSize(18)
    pdf.setFont(undefined, 'bold')
    pdf.text('Financial Report', 14, y)
    y += 10

    // Date
    pdf.setFontSize(10)
    pdf.setFont(undefined, 'normal')
    pdf.setTextColor(100)
    pdf.text(`Report Date: ${new Date().toLocaleDateString()}`, 14, y)
    y += 8

    // Summary section
    pdf.setTextColor(0)
    pdf.setFontSize(12)
    pdf.setFont(undefined, 'bold')
    pdf.text('Summary', 14, y)
    y += 8

    pdf.setFontSize(10)
    pdf.setFont(undefined, 'normal')

    const summaryItems = [
      { label: 'Total Payments', value: summary.total_payments },
      { label: 'Processed Today', value: summary.processed_today },
      { label: 'Pending Approvals', value: summary.pending_approvals },
      { label: 'Failed Transactions', value: summary.failed_transactions }
    ]

    summaryItems.forEach(item => {
      pdf.text(`${item.label}:`, 14, y)
      pdf.setFont(undefined, 'bold')
      pdf.text(String(item.value), pageWidth - 40, y)
      pdf.setFont(undefined, 'normal')
      y += 7
    })

    pdf.save(`${filename}.pdf`)
  } catch (error) {
    console.error('Error generating financial report:', error)
    throw error
  }
}
