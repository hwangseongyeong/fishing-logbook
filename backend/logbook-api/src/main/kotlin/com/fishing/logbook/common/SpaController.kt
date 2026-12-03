package com.fishing.logbook.common

import org.springframework.stereotype.Controller
import org.springframework.web.bind.annotation.GetMapping

/**
 * 프론트(React SPA) 라우트 새로고침 대응: /login, /feed, /map, /trips/12, /users/3 같은 경로를 index.html 로 넘긴다.
 * 점(.)이 들어간 경로(정적 파일)와 /api, /uploads, /h2-console 은 대상이 아님.
 * index.html 은 Gradle processResources 가 frontend/dist 를 static/ 으로 복사해 둔 것.
 */
@Controller
class SpaController {
    @GetMapping("/", "/login", "/feed", "/map", "/trips/**", "/users/**")
    fun forward(): String = "forward:/index.html"
}
