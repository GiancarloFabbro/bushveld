// Bushveld for Vircon32 (RetroArch on Apple TV): a South African tile-drafting wildlife game.
// Rules: src/rules (ported from js/core.js + js/engine.js). Screens: src/ui.

#include "video.h"
#include "audio.h"
#include "input.h"
#include "time.h"
#include "string.h"
#include "math.h"
#include "memcard.h"
#include "rules/engine.h"
#include "gen/assets.h"
#include "text.h"
#include "tiles.h"
#include "ui/strings.h"
#include "ui/app.h"
#include "ui/boardview.h"
#include "ui/scr_game.h"
#include "ui/scr_menus.h"

void main()
{
    define_asset_regions();
    build_box();
    init_colors();
    init_sound();
    init_save();
    screen = SCR_TITLE;
    menu_sel = 0;

    while( true )
    {
        frame++;
        read_input();

        if( screen == SCR_TITLE ) update_title();
        else if( screen == SCR_SETUP ) update_setup();
        else if( screen == SCR_GAME ) update_game();
        else if( screen == SCR_RESULTS ) update_results();
        else update_rules();

        set_ambience( screen == SCR_GAME );

        if( screen == SCR_TITLE ) draw_title();
        else if( screen == SCR_SETUP ) draw_setup();
        else if( screen == SCR_GAME ) draw_game();
        else if( screen == SCR_RESULTS ) draw_results();
        else draw_rules();

        end_frame();
    }
}
