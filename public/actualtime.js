/* global CFG_GLPI */
window.actualTime = new function() {
   this.ajax_url = CFG_GLPI.root_doc + '/plugins/actualtime/ajax/timer.php';

   var timer;
   var popup_div = '';
// Translations
   var symb_d = '%dd';
   var symb_day = '%d day';
   var symb_days = '%d days';
   var symb_h = '%dh';
   var symb_hour = '%d hour';
   var symb_hours = '%d hours';
   var symb_min = '%dmin';
   var symb_minute = '%d minute';
   var symb_minutes = '%d minutes';
   var symb_s = '%ds';
   var symb_second = '%d second';
   var symb_seconds = '%d seconds';
   var text_pause = 'Pause';
   var text_restart = 'Restart';
   var text_done = 'Done';
   var toast = null;
   var modal = null;

   this.showTaskForm = function(e) {
      e.preventDefault();
      if (modal == null) {
         var html = `<div class="modal fade" id="modal_actualtime" role="dialog">';
            <div class="modal-dialog modal-lg">
               <div id="modal_content" class="modal-content">
               </div>
            </div>
         </div>`;
         $('body').append(html);
         modal = new bootstrap.Modal(document.getElementById('modal_actualtime'),{});
      }
      $("#modal_content").load(this.ajax_url + '?showform=true');
      modal.show();
   }

   this.timeToText = function(time, format) {
      var days = 0;
      var hours = 0;
      var minutes = 0;
      var distance = time;
      var seconds = distance % 60;
      distance -= seconds;
      var text = (format == 3 ? (seconds > 1 ? symb_seconds : symb_second) : symb_s).replace('%d', seconds);
      ;
      if (distance > 0) {
         minutes = (distance % 3600) / 60;
         distance -= minutes * 60;
         text = (format == 3 ? (minutes > 1 ? symb_minutes : symb_minute) : symb_min).replace('%d', minutes) + ' ' + text;
         if (distance > 0) {
            if (format == 2) {
               hours = distance / 3600;
               if (minutes < 10) {
                  minutes = '0' + minutes;
               }
               return symb_h.replace('%d', hours) + (seconds > 0 ? symb_min.replace('%d', minutes) + symb_s.replace('%d', (seconds < 10 ? '0' : '') + seconds) : minutes);
            }
            hours = (distance % 86400) / 3600;
            distance -= hours * 3600;
            text = (format == 3 ? (hours > 1 ? symb_hours : symb_hour) : symb_h).replace('%d', hours) + ' ' + text;
            if (distance > 0) {
               days = distance / 86400;
               text = (format == 3 ? (days > 1 ? symb_days : symb_day) : symb_d).replace('%d', days) + ' ' + text;
            }
         }
      }
      return text;
   }

   this.showTimerPopup = function(id, link, name) {
      // only if enabled in settings
      if (popup_div && toast != null) {
         const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
         popup_div = popup_div.replace(/%t/g, escape(id));
         popup_div = popup_div.replace(/%l/g, escape(link));
         popup_div = popup_div.replace(/%n/g, escape(name));
         $("#toast_body").html(popup_div);
         toast.show();
      }
   }

   this.startCount = function(task, time) {
      timer = setInterval(function () {
         time += 1;
         var timestr = window.actualTime.timeToText(time, 1);
         $("[id^='actualtime_timer_" + task + "_']").text(timestr);
         $("#toast_body span").text(timestr);
      }, 1000);
   }

   this.endCount = function() {
      clearInterval(timer);
   }

   this.fillCurrentTime = function(task, time) {
      var timestr = window.actualTime.timeToText(time, 1);
      $("[id^='actualtime_timer_" + task + "_']").text(timestr);
   }

   this.pressedButton = function(task, itemtype, val) {
      jQuery.ajax({
         type: "POST",
         url: this.ajax_url,
         dataType: 'json',
         data: {action: val, task_id: task, itemtype: itemtype},
         success: function (result) {
            if (result['type'] == 'info') {
               if (val == 'start') {
                  window.actualTime.startCount(task, result['time']);
                  $("[id^='actualtime_timer_" + task + "_']").css('color', 'red');
                  $("[id^='actualtime_button_" + task + "_1_']").attr('value', text_pause).attr('action', 'pause').css('background-color', 'orange').prop('disabled', false);
                  $("[id^='actualtime_button_" + task + "_1_']").html('<span>' + text_pause + '</span>');
                  $("[id^='actualtime_button_" + task + "_2_']").attr('action', 'end').css('background-color', 'red').prop('disabled', false);
                  window.actualTime.showTimerPopup(result['parent_id'], result['link'], result['name']);
                  $("[id^='actualtime_faclock_" + task + "_']").addClass('ti ti-clock').css('color', 'red');
                  return;
               } else if ((val == 'end') || (val == 'pause')) {
                  window.actualTime.endCount();
                  //$("#actualtime_popup").remove();
                  toast.hide();
                  // Update all forms of this task (normal and modal)
                  $("[id^='actualtime_timer_" + task + "_']").css('color', 'black');
                  $("[id^='actualtime_faclock_" + task + "_']").css('color', 'black');
                  var timestr = window.actualTime.timeToText(result['time'], 1);
                  $("[id^='actualtime_timer_" + task + "_']").text(timestr);
                  $("[id^='actualtime_segment_" + task + "_']").html(result['segment']);
                  if (val == 'end') {
                     // Update state fields also (as Done)
                     $("select[name='state']").attr('data-track-changes', '');
                     // Same visual change as the core change_task_state() of the timeline
                     $("div[data-itemtype='" + itemtype + "'][data-items-id='" + task + "'] .todo-list-state .task-state-checkbox")
                        .prop('checked', true).attr('title', text_done).attr('aria-label', text_done)
                        .closest('.timeline-item').find('.read-only-content').addClass('done');
                     $("input[type='hidden'][name='id'][value='" + task + "']").closest("div[data-itemtype='"+itemtype+"'][data-items-id='"+task+"']").find("select[name='state']").val(2).trigger('change');
                     $("select[name='state']").removeAttr('data-track-changes');
                     $("[id^='actualtime_button_" + task + "_']").attr('action', '').css('background-color', 'gray').prop('disabled', true);
                     if (typeof result["task_time"] !== 'undefined' && result["task_time"] != 0) {
                        var actiontime = $("input[type='hidden'][name='id'][value='" + task + "']").closest("div[data-itemtype='"+itemtype+"'][data-items-id='"+task+"']").find("select[name='actiontime']");
                        actiontime.attr('data-track-changes', '');
                        actiontime.val(result['task_time']).trigger('change');
                        actiontime.removeAttr('data-track-changes');
                        $("div[data-itemtype='"+itemtype+"'][data-items-id='"+task+"'] span.actiontime").text(window.actualTime.timeToText(result['task_time'], 1));
                     }
                  } else {
                     $("[id^='actualtime_button_" + task + "_1_']").attr('value', text_restart).attr('action', 'start').css('background-color', 'green').prop('disabled', false);
                     $("[id^='actualtime_button_" + task + "_1_']").html('<span>' + text_restart + '</span>');
                  }
               }
            }
            switch (result['type']) {
               case 'warning':
                  var title = __('Warning');
                  var css_class = 'bg-warning';
                  break;
               case 'info':
                  var title = _n("Information", "Informations", 1);
                  var css_class = 'bg-info';
                  break;
               default:
                  var title = __('Error');
                  var css_class = 'bg-danger';
                  break;
            }
            toast_id++;

            const html = `<div class='toast-container bottom-0 end-0 p-3 messages_after_redirect'>
               <div id='toast_js_${toast_id}' class='toast border-0 animate_animated animate__delay-2s animate__slow' role='alert' aria-live='assertive' aria-atomic='true'>
                  <div class='toast-header ${css_class} text-white'>
                     <strong class='me-auto'>${title}</strong>
                     <button type='button' class='btn-close' data-bs-dismiss='toast' aria-label='${__('Close')}'></button>
                  </div>
                  <div class='toast-body'>
                     ${result['message']}
                  </div>
               </div>
            </div>`;
            $('body').append(html);

            const toasttemp = new bootstrap.Toast(document.querySelector('#toast_js_' + toast_id), {
               delay: 10000,
            });
            toasttemp.show();
         }
      });
   }

   this.init = function(ajax_url) {
      window.actualTime.ajax_url = ajax_url;
      if (!$("#toast_actualtime").length) {
         const html = `<div class='toast-container bottom-0 start-0 p-3 messages_after_redirect'  id='toast_actualtime'>
            <div class='toast border-0 animate__animated animate__tada animate__delay-2s animate__slow' role='alert' aria-live='assertive' aria-atomic='true'>
               <div class='toast-header bg-info text-white'>
                  <strong class='me-auto'>${_n('Information', 'Informations', 1)}</strong>
                  <button type='button' class='btn-close' data-bs-dismiss='toast' aria-label='${__('Close')}'></button>
               </div>
               <div id='toast_body' class='toast-body'></div>
            </div>
         </div>`;
         $('body').append(html);
         toast = new bootstrap.Toast(document.querySelector('#toast_actualtime .toast:not(.show)'), {autohide:false});
      }

      // Initialize
      jQuery.ajax({
         type: 'GET',
         url: window.actualTime.ajax_url + '?footer',
         dataType: 'json',
         success: function (result) {
            symb_d = result['symb_d'];
            symb_day = result['symb_day'];
            symb_days = result['symb_days'];
            symb_h = result['symb_h'];
            symb_hour = result['symb_hour'];
            symb_hours = result['symb_hours'];
            symb_min = result['symb_min'];
            symb_minute = result['symb_minute'];
            symb_minutes = result['symb_minutes'];
            symb_s = result['symb_s'];
            symb_second = result['symb_second'];
            symb_seconds = result['symb_seconds'];
            text_warning = result['text_warning'];
            text_pause = result['text_pause'];
            text_restart = result['text_restart'];
            text_done = result['text_done'];
            popup_div = result['popup_div'];

            if (result['parent_id']) {
               window.actualTime.startCount(result['task_id'], result['time']);
               window.actualTime.showTimerPopup(result['parent_id'], result['link'], result['name']);
            }
         }
      });
   }
}();

$(document).ready(function(){
   var url = CFG_GLPI.root_doc + "/plugins/actualtime/ajax/timer.php";
   window.actualTime.init(url);
});

/**
 * Initialisation of the templates' markers.
 *
 * Templates do not carry inline scripts (CSP): they output a hidden element
 * <span data-actualtime-init="<handler>" data-config="<json>"> that is processed here, once,
 * both for the elements of the page and for those injected later (timeline, modals, ajax).
 */
(function() {
   const itemSelector = (itemtype, task_id) => "div[data-itemtype='" + itemtype + "'][data-items-id='" + task_id + "']";
   const bindButton = (cfg, button_id) => {
      $('#' + button_id).on('click', function() {
         window.actualTime.pressedButton(cfg.task_id, cfg.itemtype, $(this).attr('action'));
      });
   };

   const handlers = {
      // Autostart switch of the new task form
      autostart: function(cfg) {
         if ($('#actualtime_autostart').length == 0) {
            $('#new-' + cfg.itemtype + '-block div.itiltask form > div.row div.row').first().append(cfg.field);
         }
      },

      // "Assign to me" button of a task assigned to another technician
      assign_me: function(cfg) {
         const button_id = 'actualtime_addme_' + cfg.rand;
         const form_id = 'actualtime_form_addme_' + cfg.rand;
         if ($('#' + button_id).length == 0) {
            $(itemSelector(cfg.itemtype, cfg.task_id) + " div.itiltask form select[name='users_id_tech']")
               .parent().append(cfg.button);
         }
         if ($('#' + form_id).length == 0) {
            $('#itil-object-container').parent().append(cfg.form);
         }
      },

      // Timer of a task form: ITIL tasks and project tasks
      timer: function(cfg) {
         if (cfg.can_run) {
            bindButton(cfg, 'actualtime_button_' + cfg.task_id + '_1_' + cfg.rand);
            bindButton(cfg, 'actualtime_button_' + cfg.task_id + '_2_' + cfg.rand);
         }
         window.actualTime.fillCurrentTime(cfg.task_id, cfg.time);
      },

      // Timer of a task in the ITIL timeline: total time in the header and start/pause button
      timeline: function(cfg) {
         const task_item = $(itemSelector(cfg.itemtype, cfg.task_id));
         if (cfg.show_box && $("[id^='actualtime_faclock_" + cfg.task_id + "_']").length == 0) {
            task_item.find('div.card-body div.timeline-header div.creator').append(cfg.box);
            if (cfg.time > 0) {
               window.actualTime.fillCurrentTime(cfg.task_id, cfg.time);
            }
         }
         if (cfg.auto_open) {
            // Running timer on this task: open its edit form, once the timeline scripts (edit handler included) have run
            setTimeout(() => task_item.find('div.card-body a.edit-timeline-item').trigger('click'), 0);
         }
         if (cfg.show_button) {
            const button_id = 'actualtime_button_' + cfg.task_id + '_1_' + cfg.rand;
            if ($('#' + button_id).length == 0) {
               task_item.find('div.todo-list-state').append(cfg.button);
            }
            bindButton(cfg, button_id);
         }
      },

      // End date picker of the modify timers form: limits of each segment
      datepicker_limits: function(cfg) {
         // flatpickr is initialised (wrap mode) on the container by the core datetime macro
         const picker = document.getElementById(cfg.id)?._flatpickr;
         if (picker) {
            picker.set('minDate', cfg.min_date);
            picker.set('maxDate', cfg.max_date);
         }
      },
   };

   const initMarker = function(marker) {
      if (marker.dataset.actualtimeDone) {
         return;
      }
      marker.dataset.actualtimeDone = '1';
      const handler = handlers[marker.dataset.actualtimeInit];
      if (!handler) {
         return;
      }
      let cfg;
      try {
         cfg = JSON.parse(marker.dataset.config || '{}');
      } catch (e) {
         return;
      }
      handler(cfg);
   };

   const scan = function(node) {
      if (node.nodeType !== Node.ELEMENT_NODE) {
         return;
      }
      if (node.matches('[data-actualtime-init]')) {
         initMarker(node);
      }
      node.querySelectorAll('[data-actualtime-init]').forEach(initMarker);
   };

   new MutationObserver(function(mutations) {
      mutations.forEach(mutation => mutation.addedNodes.forEach(scan));
   }).observe(document.documentElement, {childList: true, subtree: true});

   $(function() {
      scan(document.body);
   });
})();
