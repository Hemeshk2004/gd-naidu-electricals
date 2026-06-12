import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export async function downloadInvoicePdf(
    invoice,
    items
) {

    const doc = new jsPDF();

    doc.setFontSize(18);

    doc.text(
        "GD Naidu Electricals",
        14,
        20
    );

    doc.setFontSize(11);

    doc.text(
        `Invoice No : ${invoice.invoice_number}`,
        14,
        35
    );

    doc.text(
        `Date : ${invoice.invoice_date}`,
        14,
        42
    );

    doc.text(
        `Customer : ${invoice.customer_name}`,
        14,
        49
    );

    doc.text(
        `Phone : ${invoice.phone || ""}`,
        14,
        56
    );

    autoTable(doc, {

        startY: 65,

        head: [[
            "S.No",
            "Product",
            "Qty",
            "Rate",
            "Amount"
        ]],

        body: items.map(
            (item, index) => [

                index + 1,

                item.product_name,

                item.quantity,

                item.rate,

                item.amount

            ]
        )

    });

    let y =
        doc.lastAutoTable.finalY + 10;

    doc.text(
        `Sub Total : Rs.${Number(invoice.subtotal).toFixed(2)}`,
        14,
        y
    );

    y += 8;

    doc.text(
        `Tax Amount : Rs.${Number(invoice.tax_amount).toFixed(2)}`,
        14,
        y
    );

    y += 8;

    doc.text(
        `Due Amount : Rs.${Number(invoice.due_amount).toFixed(2)}`,
        14,
        y
    );

    y += 8;

    doc.text(
        `Grand Total : Rs.${Number(invoice.grand_total).toFixed(2)}`,
        14,
        y
    );

    y += 8;

    doc.text(
        `Amount Paid : Rs.${Number(invoice.amount_paid).toFixed(2)}`,
        14,
        y
    );

    y += 8;

    doc.text(
        `Balance Due : Rs.${Number(invoice.balance_due).toFixed(2)}`,
        14,
        y
    );

    y += 15;

    doc.text(
        "Thank You",
        14,
        y
    );

    doc.text(
        "GD Naidu Electricals",
        14,
        y + 8
    );

    doc.save(
        `${invoice.invoice_number}.pdf`
    );
}