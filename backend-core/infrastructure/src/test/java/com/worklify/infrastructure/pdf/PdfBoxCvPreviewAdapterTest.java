package com.worklify.infrastructure.pdf;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;

class PdfBoxCvPreviewAdapterTest {

    private final PdfBoxCvPreviewAdapter adapter = new PdfBoxCvPreviewAdapter();

    private static byte[] pdf(PDRectangle size) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage(size));
            doc.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void imageAlwaysFitsTheFrame() throws IOException {
        for (PDRectangle size : new PDRectangle[]{PDRectangle.A4, new PDRectangle(14_000, 20), new PDRectangle(20, 14_000)}) {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(adapter.renderFirstPage(pdf(size)).orElseThrow()));
            assertThat(image.getWidth()).isBetween(1, PdfBoxCvPreviewAdapter.MAX_WIDTH + 1);
            assertThat(image.getHeight()).isBetween(1, PdfBoxCvPreviewAdapter.MAX_HEIGHT + 1);
        }
    }

    @Test
    void rendersEachPageAndReportsTheTotal() throws IOException {
        byte[] twoPages;
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.addPage(new PDPage(new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth())));
            doc.save(out);
            twoPages = out.toByteArray();
        }
        var first = adapter.renderPage(twoPages, 1).orElseThrow();
        var second = adapter.renderPage(twoPages, 2).orElseThrow();
        assertThat(first.totalPages()).isEqualTo(2);
        BufferedImage portrait = ImageIO.read(new ByteArrayInputStream(first.image()));
        BufferedImage landscape = ImageIO.read(new ByteArrayInputStream(second.image()));
        assertThat(portrait.getWidth()).isGreaterThan(PdfBoxCvPreviewAdapter.MAX_WIDTH).isLessThan(portrait.getHeight());
        assertThat(landscape.getWidth()).isGreaterThan(landscape.getHeight());
        assertThat(adapter.renderPage(twoPages, 3)).isEmpty();
        assertThat(adapter.renderPage(twoPages, 0)).isEmpty();
    }

    @Test
    void brokenFileGivesNoImage() {
        assertThat(adapter.renderFirstPage("%PDF-1.7 hỏng".getBytes())).isEmpty();
    }
}
