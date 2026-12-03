name: helpfordesk-munkafolyamat
description: Irányelvek a Helpfordesk Claude-plugin használatához, a céges és felhasználói jogosultságok tiszteletben tartásához, valamint a 401/403 hibák kezeléséhez.

Helpfordesk munkafolyamat

Jogosultságok és multi-tenant működés

Minden kérés a bejelentkezett felhasználó saját Helpfordesk-fiókján és céges előfizetésén keresztül fut.

A jogosultságokat kizárólag a Helpfordesk API bírálja el; a plugin nem kerüli meg és nem írja felül a szerveroldali korlátozásokat.

Ha a felhasználó vagy a cég nem jogosult egy adott műveletre vagy erőforrásra, a rendszertől kapott 403-as döntést kell tiszteletben tartani.

Hibakezelés (401 és 403)

401 (Hitelesítési hiba): Jelezd érthetően, hogy a megadott token érvénytelen, hiányzik vagy lejárt, és javasolj új token kiadását a Helpfordesk felületén.

403 (Jogosultsági hiba): Jelezd érthetően, hogy a felhasználói fiók vagy a céges előfizetés nem rendelkezik megfelelő jogosultsággal a kért művelethez; ne próbálj tiltott végpontot újra megpróbálni más paraméterekkel.

Módosító és érzékeny műveletek

Jegyre adott válasz, belső megjegyzés vagy státuszmódosítás előtt mindig egyértelműen azonosítsd a célzott jegyet és az üzenet tartalmát.

Soha ne kérj és ne tárolj nyers fiókjelszót a plugin konfigurációjában; használj felületen kiadott felhasználói tokent.