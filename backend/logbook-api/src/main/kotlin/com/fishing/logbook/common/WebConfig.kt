package com.fishing.logbook.common

import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Configuration
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer
import java.nio.file.Files
import java.nio.file.Paths

/** 업로드된 파일을 `/uploads` 경로로 정적 서빙 */
@Configuration
class WebConfig(
    @Value("\${app.upload-dir}") private val uploadDir: String,
) : WebMvcConfigurer {
    override fun addResourceHandlers(registry: ResourceHandlerRegistry) {
        // 폴더가 없을 때 toUri()는 끝에 '/'를 붙이지 않아 리소스 위치가 깨진다 → 미리 만들고 '/' 보장
        val dir = Paths.get(uploadDir).toAbsolutePath()
        Files.createDirectories(dir)
        val location = dir.toUri().toString().let { if (it.endsWith("/")) it else "$it/" }
        registry.addResourceHandler("/uploads/**").addResourceLocations(location)
    }
}
