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

// #define SHOW_LOAD   // show the CPU meter (development)
int load_peak;

// =============================================================================
//   REDRAW ONLY WHEN SOMETHING CHANGES
//   The screen keeps its last picture, so idle frames skip drawing entirely.
//   That keeps the work per frame low, which RetroArch's Vircon32 core needs
//   to hold 60 fps on weaker hardware (missed frames make the audio crackle).
// =============================================================================

int last_screen;

bool input_active( int v ) { return v > 0 || v == -1; }

bool any_input()
{
    return input_active( in_left ) || input_active( in_right ) || input_active( in_up ) || input_active( in_down )
        || input_active( in_a ) || input_active( in_b ) || input_active( in_x ) || input_active( in_y )
        || input_active( in_l ) || input_active( in_r ) || input_active( in_start );
}

bool effects_running()
{
    if( banner_n > 0 ) return true;
    for( int i = 0; i < TOAST_MAX; i++ ) if( toast_time[ i ] > 0 ) return true;
    for( int i = 0; i < FLOATER_MAX; i++ ) if( floater_time[ i ] > 0 ) return true;
    return false;
}

// highlights that pulse gently: refreshed a few times a second only
bool pulsing()
{
    if( screen != SCR_GAME || show_guide || show_pause || gm_state != GM_HUMAN || dialog != DLG_NONE ) return false;
    return G.phase != PHASE_CHOOSE || mode == MODE_MOVE;
}

bool needs_redraw()
{
    if( screen != last_screen ) return true;
    if( any_input() || effects_running() ) return true;
    if( screen == SCR_GAME && ( gm_state == GM_BOT || gm_state == GM_WAIT ) ) return true;
    if( screen == SCR_RESULTS && res_timer < 130 ) return true;
    if( pulsing() ) return frame % 6 == 0;
    return false;
}

void main()
{
    define_asset_regions();
    build_box();
    init_colors();
    init_sound();
    init_save();
    screen = SCR_TITLE;
    menu_sel = 0;
    last_screen = -1;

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

        if( needs_redraw() )
        {
            last_screen = screen;
            if( screen == SCR_TITLE ) draw_title();
            else if( screen == SCR_SETUP ) draw_setup();
            else if( screen == SCR_GAME ) draw_game();
            else if( screen == SCR_RESULTS ) draw_results();
            else draw_rules();

#ifdef SHOW_LOAD
            int load = get_cycle_counter() / 2500;
            if( load > load_peak || frame % 60 == 0 ) load_peak = load;
            sb_clear(); sb_add( "CPU " ); sb_num( load_peak ); sb_ch( '%' );
            fill_rect( 560, 0, 80, 20, C_SHADE );
            text( &font_body, 566, 2, sb, C_GOLD );
#endif
        }
        end_frame();
    }
}
